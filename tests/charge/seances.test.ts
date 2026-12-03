import { describe, expect, it } from "vitest";
import { estimerChargeSeance, type DonneesCharge } from "@/lib/charge/seances";
import { calculerZones, type Sport, type ValeursSeuil } from "@/lib/metrics/zones";
import { grouperZones, type SeuilAvecZones } from "@/lib/seuils/types";

const valeurs = (v: Partial<ValeursSeuil>): ValeursSeuil => ({
  fcMax: 198, lt1Fc: 160, lt2Fc: 180, lt1Kmh: 14, lt2Kmh: 17, ftpW: null, cssS100m: null, ...v,
});
const seuil = (sport: Sport, dateEffet: string, v: Partial<ValeursSeuil> = {}): SeuilAvecZones => {
  const vals = valeurs(v);
  return {
    seuil: { ...vals, id: `${sport}-${dateEffet}`, sport, dateEffet, source: null, notes: null },
    zones: grouperZones(calculerZones(sport, vals)),
  };
};

const DONNEES: DonneesCharge = {
  seuils: [
    seuil("course", "2026-04-01"),
    seuil("course", "2027-01-01", { lt2Kmh: 18 }),
    seuil("velo", "2026-04-01", { lt1Fc: 152, lt2Fc: 172, ftpW: 287 }),
  ],
  fcRepos: [{ date: "2026-11-30", fcRepos: 49 }],
};
const allureLt2 = { version: 1 as const, elements: [], cible: { type: "allure" as const, mode: "plage" as const, min: 17, max: 17 } };

describe("Charge estimée des séances prévues", () => {
  it("seuils en vigueur à la date prévue", () => {
    const avant = estimerChargeSeance({ date: "2026-12-10", sport: "course", structure: allureLt2, dureeS: 3600, distanceM: null }, DONNEES);
    const apres = estimerChargeSeance({ date: "2027-01-10", sport: "course", structure: allureLt2, dureeS: 3600, distanceM: null }, DONNEES);
    expect(avant.charge).toBe(100);
    expect(apres.charge).toBeCloseTo(89.2, 1);
  });

  it("FC pour le futur : dernière FC au repos connue", () => {
    const r = estimerChargeSeance(
      { date: "2027-02-01", sport: "trail", structure: { version: 1, elements: [], cible: { type: "fc", mode: "plage", min: 180, max: 180 } }, dureeS: 3600, distanceM: null },
      DONNEES,
    );
    expect(r.charge).toBe(100);
  });

  it("vélo : zone de puissance Z4 (milieu 280 W)", () => {
    const r = estimerChargeSeance(
      { date: "2026-12-10", sport: "home_trainer", structure: { version: 1, elements: [], cible: { type: "puissance", mode: "zone", zone: 4 } }, dureeS: 3600, distanceM: null },
      DONNEES,
    );
    expect(r.charge).toBeCloseTo(95.2, 0);
  });

  it("avant tout seuil : inconnue", () => {
    const r = estimerChargeSeance({ date: "2025-01-01", sport: "course", structure: allureLt2, dureeS: 3600, distanceM: null }, DONNEES);
    expect(r.charge).toBeNull();
  });
});
