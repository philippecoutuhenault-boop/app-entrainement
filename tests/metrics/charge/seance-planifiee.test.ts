import { describe, expect, it } from "vitest";
import { calculerChargeActivite } from "@/lib/metrics/charge/methode";
import { chargeSeancePlanifiee, type ContexteSeance } from "@/lib/metrics/charge/seance-planifiee";
import { zonesAllure, zonesFc, zonesPuissance, type ValeursSeuil } from "@/lib/metrics/zones";
import type { Structure } from "@/lib/seances/structure";

const COURSE: ValeursSeuil = { fcMax: 198, lt1Fc: 160, lt2Fc: 180, lt1Kmh: 14, lt2Kmh: 17, ftpW: null, cssS100m: null };
const VELO: ValeursSeuil = { fcMax: 198, lt1Fc: 152, lt2Fc: 172, lt1Kmh: null, lt2Kmh: null, ftpW: 287, cssS100m: null };
const CTX_COURSE: ContexteSeance = {
  seuil: COURSE,
  seuilCourse: COURSE,
  zones: { fc: zonesFc(160, 180, 198), allure: zonesAllure(14, 17), puissance: [] },
  fcRepos: 49,
};
const CTX_VELO: ContexteSeance = {
  seuil: VELO,
  seuilCourse: COURSE,
  zones: { fc: zonesFc(152, 172, 198, true), allure: [], puissance: zonesPuissance(287) },
  fcRepos: 49,
};
const simple = (cible: Structure["cible"]): Structure => ({ version: 1, elements: [], cible });

describe("Charge estimée d'une séance planifiée", () => {
  it("critère 3a : « 2 h en Z2 » = activité de 2 h à FC constante au milieu de Z2", () => {
    const prevue = chargeSeancePlanifiee(
      { sport: "trail", structure: simple({ type: "fc", mode: "zone", zone: 2 }), dureeS: 7200, distanceM: null },
      CTX_COURSE,
    );
    const t = Array.from({ length: 7200 }, (_, i) => i);
    const realisee = calculerChargeActivite({
      sport: "trail",
      sousSport: null,
      dureeS: 7200,
      distanceM: null,
      fcMoy: null,
      puissanceNorm: null,
      flux: { temps: t, fc: t.map(() => 150), vitesse: null, puissance: null },
      seuil: COURSE,
      seuilCourse: COURSE,
      fcRepos: 49,
    });
    expect(prevue.partielle).toBe(false);
    expect(Math.abs(prevue.charge! - realisee.charge!)).toBeLessThanOrEqual(0.1);
  });

  it("plage de puissance : milieu de la plage", () => {
    const r = chargeSeancePlanifiee(
      { sport: "home_trainer", structure: simple({ type: "puissance", mode: "plage", min: 280, max: 294 }), dureeS: 3600, distanceM: null },
      CTX_VELO,
    );
    expect(r.charge).toBeCloseTo(100, 0);
  });

  it("structurée : échauffement + 5 × [4 min Z4 allure + 2 min sans cible] → partielle", () => {
    const structure: Structure = {
      version: 1,
      cible: null,
      elements: [
        { genre: "echauffement", mesure: { type: "duree", secondes: 900 }, cible: { type: "allure", mode: "plage", min: 17, max: 17 } },
        {
          genre: "repetition",
          repetitions: 5,
          etapes: [
            { genre: "effort", mesure: { type: "duree", secondes: 240 }, cible: { type: "allure", mode: "plage", min: 17, max: 17 } },
            { genre: "recuperation", mesure: { type: "duree", secondes: 120 }, cible: null },
          ],
        },
      ],
    };
    const r = chargeSeancePlanifiee({ sport: "course", structure, dureeS: null, distanceM: null }, CTX_COURSE);
    // 15 min + 20 min à LT2 = 35 min → 58,3; la récupération sans cible n'est pas comptée.
    expect(r.charge).toBeCloseTo(58.3, 1);
    expect(r.partielle).toBe(true);
  });

  it("séance simple en distance : durée déduite de l'allure cible", () => {
    const r = chargeSeancePlanifiee(
      { sport: "course", structure: simple({ type: "allure", mode: "plage", min: 17, max: 17 }), dureeS: null, distanceM: 17000 },
      CTX_COURSE,
    );
    expect(r.charge).toBeCloseTo(100, 0);
  });

  it("sans cible : inconnue", () => {
    const r = chargeSeancePlanifiee({ sport: "musculation", structure: simple(null), dureeS: 3600, distanceM: null }, CTX_COURSE);
    expect(r).toEqual({ charge: null, partielle: false });
  });
});
