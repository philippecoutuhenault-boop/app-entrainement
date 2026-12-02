import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { ErreurBase } from "@/lib/activites/erreur-base";
import { importerOctetsFit } from "@/lib/activites/import-commun";
import { depotMemoire } from "./depot-memoire";

const fit = new Uint8Array(readFileSync(path.join(__dirname, "..", "fixtures", "course-2026-11-29.fit")));
const DEBUT = new Date("2026-11-29T18:42:34Z");

describe("importerOctetsFit", () => {
  it("importe un .FIT : fichier brut téléversé, identifiant externe = sha-256", async () => {
    const m = depotMemoire();
    const r = await importerOctetsFit(fit, m.depot, { source: "fit" });
    expect(r.statut).toBe("importe");
    expect(m.activites).toHaveLength(1);
    expect(m.activites[0]?.source).toBe("fit");
    expect(m.activites[0]?.id_externe).toMatch(/^[0-9a-f]{64}$/);
    expect(m.televersements).toEqual([`utilisateur-1/${m.activites[0]?.id_externe}.fit`]);
  });

  it("garde la source et l'identifiant Garmin pour la synchro", async () => {
    const m = depotMemoire();
    const r = await importerOctetsFit(fit, m.depot, { source: "garmin", idExterne: "25239421358" });
    expect(r.statut).toBe("importe");
    expect(m.activites[0]).toMatchObject({ source: "garmin", id_externe: "25239421358", sport: "course" });
  });

  it("type Garmin reconnu (virtual_run) : prioritaire sur le .FIT, nom d'origine gardé", async () => {
    const m = depotMemoire();
    const r = await importerOctetsFit(fit, m.depot, { source: "garmin", idExterne: "1", typeGarmin: "virtual_run" });
    expect(r.statut).toBe("importe");
    expect(m.activites[0]).toMatchObject({ sport: "course", sous_sport: "virtuel", sport_origine: "virtual_run" });
  });

  it("type Garmin virtual_ride : home-trainer, virtuel", async () => {
    const m = depotMemoire();
    await importerOctetsFit(fit, m.depot, { source: "garmin", idExterne: "1", typeGarmin: "virtual_ride" });
    expect(m.activites[0]).toMatchObject({ sport: "home_trainer", sous_sport: "virtuel", sport_origine: "virtual_ride" });
  });

  it("type Garmin inconnu : le sport du .FIT est gardé, le nom Garmin conservé", async () => {
    const m = depotMemoire();
    const r = await importerOctetsFit(fit, m.depot, { source: "garmin", idExterne: "1", typeGarmin: "pickleball" });
    expect(r.statut).toBe("importe");
    expect(m.activites[0]).toMatchObject({ sport: "course", sport_origine: "pickleball" });
  });

  it("import manuel : nom d'origine lu dans le .FIT", async () => {
    const m = depotMemoire();
    await importerOctetsFit(fit, m.depot, { source: "fit" });
    expect(m.activites[0]?.sport_origine).toMatch(/^running/);
  });

  it("doublon à 60 s près : rien n'est téléversé ni ajouté", async () => {
    const m = depotMemoire([
      { source: "fit", id_externe: "sha", debut: new Date(DEBUT.getTime() + 45_000), sport: "trail" },
    ]);
    const r = await importerOctetsFit(fit, m.depot, { source: "garmin", idExterne: "25239421358" });
    expect(r).toMatchObject({ statut: "doublon", id: "existante-1" });
    expect(m.activites).toHaveLength(1);
    expect(m.televersements).toEqual([]);
  });

  it("fichier illisible : erreur claire", async () => {
    const m = depotMemoire();
    const r = await importerOctetsFit(new Uint8Array([1, 2, 3]), m.depot, { source: "fit" });
    expect(r.statut).toBe("erreur");
  });

  it("échec d'enregistrement : le fichier téléversé est retiré", async () => {
    const m = depotMemoire();
    m.depot.importer = async () => {
      throw new Error("base indisponible");
    };
    const console_ = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const r = await importerOctetsFit(fit, m.depot, { source: "fit" });
    console_.mockRestore();
    expect(r).toEqual({ statut: "erreur", message: "Enregistrement de l'activité refusé : base indisponible." });
    expect(m.fichiers.size).toBe(0);
  });

  it("contrainte de la base refusée : la vraie cause est dans le message", async () => {
    const m = depotMemoire();
    m.depot.importer = async () => {
      throw new ErreurBase(
        "23514",
        'new row for relation "activities" violates check constraint "activities_sous_sport_check"',
      );
    };
    const console_ = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const r = await importerOctetsFit(fit, m.depot, { source: "fit" });
    console_.mockRestore();
    expect(r).toEqual({
      statut: "erreur",
      message:
        "Enregistrement de l'activité refusé : valeur hors des limites acceptées par la base (contrainte activities_sous_sport_check).",
    });
  });

  it("échec du téléversement ou de la recherche de doublon : cause affichée", async () => {
    const console_ = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const m = depotMemoire();
    m.depot.televerser = async () => {
      throw new ErreurBase(undefined, "The object exceeded the maximum allowed size");
    };
    expect(await importerOctetsFit(fit, m.depot, { source: "fit" })).toEqual({
      statut: "erreur",
      message: "Enregistrement du fichier .FIT impossible : The object exceeded the maximum allowed size.",
    });
    const m2 = depotMemoire();
    m2.depot.trouverDoublon = async () => {
      throw new ErreurBase("42501", "permission denied for function trouver_doublon_pour");
    };
    expect(await importerOctetsFit(fit, m2.depot, { source: "fit" })).toEqual({
      statut: "erreur",
      message: "Vérification des doublons impossible : accès refusé par la base (droits ou sécurité des lignes).",
    });
    console_.mockRestore();
  });
});
