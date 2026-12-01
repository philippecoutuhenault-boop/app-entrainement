import { describe, expect, it } from "vitest";
import { lignesTempsEnZones } from "@/lib/activites/affichage";
import { zonesFc } from "@/lib/metrics/zones";

const zones = zonesFc(160, 180, 198);

describe("lignesTempsEnZones", () => {
  it("bornes selon la règle de classement et parts du temps avec signal", () => {
    const lignes = lignesTempsEnZones(
      { fc: { 1: 600, 2: 300, 3: 100, 4: 0, 5: 0 }, avec_signal: 1000, sans_signal: 20 },
      zones,
    )!;
    expect(lignes.map((l) => l.bornes)).toEqual(["< 140", "140–160", "161–174", "175–182", "≥ 183"]);
    expect(lignes.map((l) => l.pourcent)).toEqual([60, 30, 10, 0, 0]);
  });

  it("aucune zone (natation) → null", () => {
    expect(lignesTempsEnZones({ fc: null, avec_signal: 0, sans_signal: 1800 }, [])).toBeNull();
    expect(lignesTempsEnZones(null, zones)).toBeNull();
  });

  it("zones inconnues → bornes « — »", () => {
    const lignes = lignesTempsEnZones({ fc: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }, avec_signal: 0, sans_signal: 0 }, [])!;
    expect(lignes.every((l) => l.bornes === "—" && l.pourcent === 0)).toBe(true);
  });
});
