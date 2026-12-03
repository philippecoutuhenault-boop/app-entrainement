import { describe, expect, it } from "vitest";
import { ajouterJours } from "@/lib/dates";
import type { FormeReelle } from "@/lib/metrics/charge/projection";
import { ecartSurSeptJours, pointsGraphique, repereFraicheur, tuilesForme } from "@/lib/tableau-de-bord/forme";

const AUJ = "2026-12-03";
const ligne = (date: string, ctl: number, atl: number, tsb: number): FormeReelle => ({ date, charge: 0, ctl, atl, tsb });

describe("Écart sur 7 jours", () => {
  const serie = [ligne("2026-11-26", 40, 50, -5), ligne(AUJ, 43.26, 45, -12.04)];
  it("hausse, baisse, avec la date de comparaison", () => {
    expect(ecartSurSeptJours(serie, AUJ, "ctl")).toEqual({ valeur: 3.3, sens: "hausse", depuis: "2026-11-26" });
    expect(ecartSurSeptJours(serie, AUJ, "atl")).toEqual({ valeur: -5, sens: "baisse", depuis: "2026-11-26" });
    expect(ecartSurSeptJours(serie, AUJ, "tsb")!.valeur).toBe(-7);
  });
  it("stable quand l'écart s'arrondit à 0,0", () => {
    const s = [ligne("2026-11-26", 40, 50, -5), ligne(AUJ, 40.04, 49.96, -5)];
    expect(ecartSurSeptJours(s, AUJ, "ctl")).toEqual({ valeur: 0, sens: "stable", depuis: "2026-11-26" });
    expect(Object.is(ecartSurSeptJours(s, AUJ, "atl")!.valeur, -0)).toBe(false);
  });
  it("null s'il manque la valeur d'il y a 7 jours", () => {
    expect(ecartSurSeptJours([ligne(AUJ, 1, 1, 0)], AUJ, "ctl")).toBeNull();
  });
});

describe("Repère descriptif de fraîcheur", () => {
  it("bornes : > +5 frais, −10 à +5 neutre, −30 à −10 en charge, < −30 très chargé", () => {
    expect(repereFraicheur(6)).toBe("frais");
    expect(repereFraicheur(5)).toBe("neutre");
    expect(repereFraicheur(0)).toBe("neutre");
    expect(repereFraicheur(-10)).toBe("neutre");
    expect(repereFraicheur(-11)).toBe("en charge");
    expect(repereFraicheur(-30)).toBe("en charge");
    expect(repereFraicheur(-31)).toBe("très chargé");
  });
  it("suit la valeur affichée (arrondie à l'unité)", () => {
    expect(repereFraicheur(5.4)).toBe("neutre");
    expect(repereFraicheur(5.5)).toBe("frais");
    expect(repereFraicheur(-10.4)).toBe("neutre");
    expect(repereFraicheur(-30.6)).toBe("très chargé");
  });
});

describe("Tuiles", () => {
  it("valeur d'aujourd'hui avec ses écarts", () => {
    const t = tuilesForme([ligne("2026-11-26", 40, 50, -5), ligne(AUJ, 42, 60, -15)], AUJ)!;
    expect(t.date).toBe(AUJ);
    expect(t.ancienne).toBe(false);
    expect(t.tuiles.map((x) => [x.mesure, x.valeur, x.ecart?.valeur])).toEqual([
      ["ctl", 42, 2],
      ["atl", 60, 10],
      ["tsb", -15, -10],
    ]);
    expect(t.repere).toBe("en charge");
  });
  it("dernière valeur plus ancienne qu'aujourd'hui : sa date est donnée", () => {
    const t = tuilesForme([ligne("2026-11-24", 40, 50, -5), ligne("2026-12-01", 42, 60, 8)], AUJ)!;
    expect(t).toMatchObject({ date: "2026-12-01", ancienne: true, repere: "frais" });
    expect(t.tuiles[0]!.ecart!.depuis).toBe("2026-11-24");
  });
  it("aucune donnée : null", () => {
    expect(tuilesForme([], AUJ)).toBeNull();
  });
});

describe("Points du graphique", () => {
  it("90 jours réels, projection reliée au dernier point réel", () => {
    const serie = Array.from({ length: 120 }, (_, i) => ligne(ajouterJours(AUJ, i - 119), 40, 50, -10));
    const projection = [1, 2].map((i) => ({ date: ajouterJours(AUJ, i), charge: 0, ctl: 39, atl: 45, tsb: -10 }));
    const p = pointsGraphique(serie, projection, AUJ);
    expect(p[0]!.date).toBe(ajouterJours(AUJ, -89));
    expect(p).toHaveLength(92);
    const auj = p.find((x) => x.date === AUJ)!;
    expect(auj).toMatchObject({ ctl: 40, ctlP: 40 }); // ancrage
    expect(p.at(-1)).toEqual({ date: "2026-12-05", ctlP: 39, atlP: 45, tsbP: -10 });
  });
});
