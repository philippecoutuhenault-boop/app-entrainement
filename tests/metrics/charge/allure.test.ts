import { describe, expect, it } from "vitest";
import { rTss, vitesseNormaliseeKmh } from "@/lib/metrics/charge/allure";
import { constant } from "./aide";

const LT2 = 17;
const proche = (v: number, attendu: number) => expect(Math.abs(v - attendu)).toBeLessThanOrEqual(0.5);

describe("rTSS (LT2 = 17 km/h)", () => {
  it("1 h à 17 km/h → 100", () => proche(rTss(3600, 17, LT2), 100));
  it("1 h à 14 km/h → 67,8", () => proche(rTss(3600, 14, LT2), 67.8));
  it("30 min à 17 km/h → 50", () => proche(rTss(1800, 17, LT2), 50));

  it("vitesse normalisée d'un flux constant (m/s → km/h)", () => {
    const { temps, valeurs } = constant(3600, 17 / 3.6);
    proche(vitesseNormaliseeKmh(temps, valeurs)!, 17);
    proche(rTss(3600, vitesseNormaliseeKmh(temps, valeurs)!, LT2), 100);
  });

  it("vitesse absente partout → null", () => {
    const { temps, valeurs } = constant(600, null);
    expect(vitesseNormaliseeKmh(temps, valeurs)).toBeNull();
  });
});
