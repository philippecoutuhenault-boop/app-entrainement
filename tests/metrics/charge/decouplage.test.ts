import { describe, expect, it } from "vitest";
import { decouplage, decouplageApplicable } from "@/lib/metrics/charge/decouplage";

describe("Découplage aérobie", () => {
  it("12 km/h à 140 bpm puis 12 km/h à 147 bpm → 4,8 %", () => {
    // 10 min d'échauffement (exclu), puis deux moitiés de 30 min.
    const temps = Array.from({ length: 4200 }, (_, i) => i);
    const fc = temps.map((t) => (t < 600 ? 120 : t < 2400 ? 140 : 147));
    const vitesse = temps.map(() => 12 / 3.6);
    const v = decouplage(temps, fc, vitesse)!;
    expect(Math.abs(v - 4.8)).toBeLessThanOrEqual(0.5);
    expect(v).toBeCloseTo(4.76, 2);
  });

  it("sans FC → null", () => {
    const temps = Array.from({ length: 4200 }, (_, i) => i);
    expect(decouplage(temps, temps.map(() => null), temps.map(() => 3))).toBeNull();
  });

  it("applicable : plus de 60 min, majoritairement Z1–Z2", () => {
    const zones = (z12: number, z3: number) => ({
      fc: { "1": 0, "2": z12, "3": z3, "4": 0, "5": 0 },
      avec_signal: z12 + z3,
      sans_signal: 0,
    });
    expect(decouplageApplicable(4000, zones(3000, 1000))).toBe(true);
    expect(decouplageApplicable(3600, zones(3000, 600))).toBe(false);
    expect(decouplageApplicable(4000, zones(1000, 3000))).toBe(false);
    expect(decouplageApplicable(4000, null)).toBe(false);
  });
});
