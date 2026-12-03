import { describe, expect, it } from "vitest";
import { estimerSeance } from "@/lib/metrics/seance-estimee";
import { structureVide } from "@/lib/seances/structure";
import { copieModele, copiesSemaine, seanceDepuisModele, valeursPrevues } from "@/lib/seances/operations";
import {
  nettoyerTags,
  ordreSuivant,
  toutesLesEtiquettes,
  validerDonneesSeance,
  versSeancePrevue,
  type ModeleSeance,
  type SeancePrevue,
} from "@/lib/seances/types";

const seance = (id: string, date: string, ordre = 0): SeancePrevue => ({
  id,
  date,
  ordre,
  titre: `Séance ${id}`,
  sport: "course",
  sousSport: null,
  type: "endurance",
  templateId: null,
  structure: structureVide(),
  dureeS: 3600,
  distanceM: 12000,
  deniveleM: null,
  notes: null,
});

describe("copiesSemaine", () => {
  it("même jour de la semaine, après les séances déjà présentes, sans rien remplacer", () => {
    const source = [seance("a", "2026-11-30"), seance("b", "2026-12-06", 1), seance("c", "2026-12-06", 0), seance("hors", "2026-12-07")];
    const cible = [{ date: "2026-12-14", ordre: 0 }];
    const copies = copiesSemaine(source, cible, "2026-12-02", "2026-12-17");
    expect(copies.map((c) => [c.titre, c.date, c.ordre])).toEqual([
      ["Séance a", "2026-12-14", 1],
      ["Séance c", "2026-12-20", 0],
      ["Séance b", "2026-12-20", 1],
    ]);
    expect(copies[0]).not.toHaveProperty("id");
  });

  it("copie vers une semaine passée", () => {
    expect(copiesSemaine([seance("a", "2026-12-02")], [], "2026-11-30", "2026-11-16")[0]!.date).toBe("2026-11-18");
  });
});

describe("séances types", () => {
  const modele: ModeleSeance = {
    id: "m1",
    nom: "5 × 4 min Z4",
    sport: "course",
    sousSport: null,
    type: "intervalles",
    structure: structureVide(),
    dureeS: 3000,
    distanceM: 10000,
    deniveleM: 40,
    notes: "Sur piste",
    tags: ["intervalles"],
  };

  it("séance créée depuis un modèle : lien vers le modèle, valeurs reprises", () => {
    expect(seanceDepuisModele(modele, "2026-12-08", 2)).toMatchObject({
      date: "2026-12-08",
      ordre: 2,
      titre: "5 × 4 min Z4",
      templateId: "m1",
      type: "intervalles",
      dureeS: 3000,
      notes: "Sur piste",
    });
  });

  it("dupliquer : « (copie) », sans identifiant", () => {
    const c = copieModele(modele);
    expect(c.nom).toBe("5 × 4 min Z4 (copie)");
    expect(c).not.toHaveProperty("id");
    expect(c.tags).toEqual(["intervalles"]);
  });

  it("étiquettes : minuscules, sans doublon, triées", () => {
    expect(nettoyerTags([" Piste ", "piste", "", "Vélo"])).toEqual(["piste", "vélo"]);
    expect(toutesLesEtiquettes([{ tags: ["vélo", "brique"] }, { tags: ["brique"] }])).toEqual(["brique", "vélo"]);
  });

  it("ordre suivant dans la journée", () => {
    expect(ordreSuivant([seance("a", "2026-12-08", 0), seance("b", "2026-12-08", 3)], "2026-12-08")).toBe(4);
    expect(ordreSuivant([], "2026-12-08")).toBe(0);
  });
});

describe("validerDonneesSeance", () => {
  const base = {
    titre: "  Sortie longue  ",
    sport: "course",
    sousSport: null,
    type: "sortie_longue",
    date: "2026-12-13",
    tags: ["Long"],
    notes: "",
    structure: structureVide(),
    dureeS: 7200,
    distanceM: null,
    deniveleM: 150,
  };

  it("séance prévue valide : titre nettoyé, notes vides → null, étiquettes ignorées", () => {
    const r = validerDonneesSeance(base, "prevue");
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.donnees).toMatchObject({ titre: "Sortie longue", notes: null, tags: [], date: "2026-12-13" });
  });

  it("modèle : la date est ignorée, les étiquettes gardées", () => {
    const r = validerDonneesSeance({ ...base, date: "n'importe" }, "modele");
    expect(r.ok && r.donnees).toMatchObject({ date: null, tags: ["long"] });
  });

  it.each([
    ["titre vide", { titre: " " }],
    ["sport inconnu", { sport: "ski" }],
    ["type inconnu", { type: "course" }],
    ["date invalide", { date: "2026-13-01" }],
    ["durée négative", { dureeS: -1 }],
    ["structure invalide", { structure: { version: 1, elements: [{ genre: "effort" }] } }],
  ])("refuse : %s", (_nom, changement) => {
    expect(validerDonneesSeance({ ...base, ...changement }, "prevue").ok).toBe(false);
  });
});

describe("valeursPrevues", () => {
  it("séance structurée : estimation; séance simple : valeurs saisies, sinon déduites", () => {
    const structuree = {
      structure: { version: 1 as const, elements: [{ genre: "effort" as const, mesure: { type: "duree" as const, secondes: 600 }, cible: null }] },
      dureeS: 9999,
      distanceM: null,
      deniveleM: 20,
    };
    expect(valeursPrevues(structuree, estimerSeance(structuree.structure, null))).toEqual({ dureeS: 600, distanceM: null, deniveleM: 20 });
    const simple = { structure: structureVide(), dureeS: 7200, distanceM: null, deniveleM: null };
    expect(valeursPrevues(simple, estimerSeance(simple.structure, null, simple))).toEqual({ dureeS: 7200, distanceM: null, deniveleM: null });
  });
});

describe("versSeancePrevue", () => {
  it("numeric en texte → nombre, structure invalide → null, type inconnu → null", () => {
    const s = versSeancePrevue({
      id: "x",
      date: "2026-12-08",
      ordre: 0,
      titre: "t",
      sport: "course",
      sous_sport: null,
      type: "zzz",
      template_id: null,
      structure: { version: 9 },
      duree_prevue_s: 60,
      distance_prevue_m: "1000.5",
      denivele_prevu_m: null,
      notes: null,
    });
    expect(s).toMatchObject({ distanceM: 1000.5, structure: null, type: null });
  });
});
