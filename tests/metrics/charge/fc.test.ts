import { describe, expect, it } from "vitest";
import { fcReserve, hrTss, hrTssConstant, parametresFcValides, trimp } from "@/lib/metrics/charge/fc";
import { constant } from "./aide";

const P = { fcMax: 198, fcRepos: 49, lt2Fc: 180 };
const proche = (v: number, attendu: number) => expect(Math.abs(v - attendu)).toBeLessThanOrEqual(0.5);

describe("hrTSS (FC max 198, repos 49, LT2 180)", () => {
  it("1 h à FC constante 180 → 100", () => {
    const { temps, valeurs } = constant(3600, 180);
    proche(hrTss(trimp(temps, valeurs, P.fcRepos, P.fcMax), P), 100);
    proche(hrTssConstant(3600, 180, P), 100);
  });

  it("1 h à FC constante 150 → 52,4", () => {
    const { temps, valeurs } = constant(3600, 150);
    proche(hrTss(trimp(temps, valeurs, P.fcRepos, P.fcMax), P), 52.4);
    proche(hrTssConstant(3600, 150, P), 52.4);
  });

  it("critère 3a : 1 h à 180 bpm donne 100 ± 2", () => {
    const { temps, valeurs } = constant(3600, 180);
    expect(Math.abs(hrTss(trimp(temps, valeurs, P.fcRepos, P.fcMax), P) - 100)).toBeLessThanOrEqual(2);
  });

  it("secondes sans FC ignorées; pause plafonnée à 10 s", () => {
    expect(trimp([0, 1, 2], [null, null, null], 49, 198)).toBe(0);
    const avecPause = trimp([0, 600], [180, 180], 49, 198);
    const deuxSecondes = trimp([0, 1], [180, 180], 49, 198);
    expect(avecPause).toBeCloseTo(deuxSecondes * (11 / 2), 9);
  });

  it("réserve bornée à [0, 1]", () => {
    expect(fcReserve(40, 49, 198)).toBe(0);
    expect(fcReserve(210, 49, 198)).toBe(1);
  });

  it("paramètres invalides", () => {
    expect(parametresFcValides({ fcMax: 198, lt2Fc: 180 })).toBe(false);
    expect(parametresFcValides({ fcMax: 40, lt2Fc: 180, fcRepos: 49 })).toBe(false);
    expect(parametresFcValides(P)).toBe(true);
  });
});
