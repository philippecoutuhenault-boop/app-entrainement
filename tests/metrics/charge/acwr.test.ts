import { describe, expect, it } from "vitest";
import { acwr, alerteAcwr, alerteMonotonie, contrainte, monotonie, monotonieAu } from "@/lib/metrics/charge/acwr";

describe("ACWR", () => {
  it("21 jours à 50 puis 7 jours à 100 → 1,6 (alerte)", () => {
    const charges = [...new Array(21).fill(50), ...new Array(7).fill(100)];
    const v = acwr(charges)!;
    expect(Math.abs(v - 1.6)).toBeLessThanOrEqual(0.5);
    expect(v).toBeCloseTo(1.6, 6);
    expect(alerteAcwr(v)).toBe(true);
  });
  it("charge stable → 1, sans alerte", () => {
    const v = acwr(new Array(28).fill(60));
    expect(v).toBeCloseTo(1, 9);
    expect(alerteAcwr(v)).toBe(false);
  });
  it("moins de 28 jours ou aucune charge → null", () => {
    expect(acwr(new Array(27).fill(50))).toBeNull();
    expect(acwr(new Array(28).fill(0))).toBeNull();
  });
});

describe("Monotonie et contrainte", () => {
  it("[100, 0, 100, 0, 100, 0, 100] → 1,15", () => {
    const v = monotonie([100, 0, 100, 0, 100, 0, 100])!;
    expect(Math.abs(v - 1.15)).toBeLessThanOrEqual(0.5);
    expect(v).toBeCloseTo(1.1547, 3);
    expect(alerteMonotonie(v)).toBe(false);
  });
  it("[80 × 7] → non calculable (null), sans plantage", () => {
    expect(monotonie(new Array(7).fill(80))).toBeNull();
    expect(contrainte(new Array(7).fill(80))).toBeNull();
    expect(alerteMonotonie(null)).toBe(false);
  });
  it("contrainte = charge de la semaine × monotonie", () => {
    const s = [100, 0, 100, 0, 100, 0, 100];
    expect(contrainte(s)).toBeCloseTo(400 * monotonie(s)!, 9);
  });
  it("monotonie au jour i : 7 jours qui finissent à i", () => {
    expect(monotonieAu([1, 2, 3], 2)).toBeNull();
    expect(monotonieAu([0, 100, 0, 100, 0, 100, 0, 100], 7)).toBeCloseTo(1.1547, 3);
  });
});
