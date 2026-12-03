import { describe, expect, it } from "vitest";
import { serieForme } from "@/lib/metrics/charge/forme";

const proche = (v: number, attendu: number, tol = 0.5) => expect(Math.abs(v - attendu)).toBeLessThanOrEqual(tol);

describe("CTL / ATL / TSB (100 par jour depuis 0)", () => {
  const serie = serieForme(new Array(42).fill(100));
  it("après 1 jour : CTL 2,38, ATL 14,29, TSB 0", () => {
    proche(serie[0]!.ctl, 2.38, 0.01);
    proche(serie[0]!.atl, 14.29, 0.01);
    expect(serie[0]!.tsb).toBe(0);
  });
  it("après 7 jours : ATL 66,0", () => proche(serie[6]!.atl, 66.0));
  it("après 42 jours : CTL 63,7", () => proche(serie[41]!.ctl, 63.7));
  it("TSB = CTL(veille) − ATL(veille)", () => {
    expect(serie[1]!.tsb).toBeCloseTo(serie[0]!.ctl - serie[0]!.atl, 9);
  });
  it("jour de repos : 0", () => {
    const s = serieForme([100, 0]);
    expect(s[1]!.atl).toBeLessThan(s[0]!.atl);
  });
});
