import { describe, expect, it } from "vitest";
import {
  formaterAllure,
  formaterAllureDepuisKmh,
  formaterMinSec,
  kmhVersMinKm,
  lireAllure,
  lireMinSec,
  minKmVersKmh,
} from "@/lib/metrics/allure";

describe("kmhVersMinKm / minKmVersKmh", () => {
  it("convertit les bornes d'allure de la SPEC", () => {
    expect(kmhVersMinKm(12.5)).toBeCloseTo(4.8, 10);
    expect(formaterAllureDepuisKmh(12.5)).toBe("4:48");
    expect(formaterAllureDepuisKmh(14)).toBe("4:17");
    expect(formaterAllureDepuisKmh(16)).toBe("3:45");
    expect(formaterAllureDepuisKmh(17)).toBe("3:32");
    expect(formaterAllureDepuisKmh(17.5)).toBe("3:26");
  });

  it("fait l'aller-retour sans perte", () => {
    for (const v of [8, 12.5, 14, 17, 21.3]) {
      expect(minKmVersKmh(kmhVersMinKm(v))).toBeCloseTo(v, 10);
    }
    expect(minKmVersKmh(4.8)).toBeCloseTo(12.5, 10);
    expect(minKmVersKmh(3.75)).toBeCloseTo(16, 10);
  });

  it("refuse une vitesse ou une allure nulle, négative ou non finie", () => {
    expect(() => kmhVersMinKm(0)).toThrow(RangeError);
    expect(() => kmhVersMinKm(-3)).toThrow(RangeError);
    expect(() => kmhVersMinKm(Number.NaN)).toThrow(RangeError);
    expect(() => minKmVersKmh(0)).toThrow(RangeError);
  });
});

describe("formatage et lecture m:ss", () => {
  it("formate en m:ss, arrondi à la seconde", () => {
    expect(formaterAllure(4.25)).toBe("4:15");
    expect(formaterMinSec(59.6)).toBe("1:00");
    expect(formaterMinSec(95)).toBe("1:35");
  });

  it("lit m:ss", () => {
    expect(lireAllure("4:48")).toBeCloseTo(4.8, 10);
    expect(lireAllure(" 3:32 ")).toBeCloseTo(3 + 32 / 60, 10);
    expect(lireMinSec("1:35")).toBe(95);
  });

  it("rejette les textes invalides", () => {
    expect(lireAllure("4:60")).toBeNull();
    expect(lireAllure("4.48")).toBeNull();
    expect(lireAllure("")).toBeNull();
    expect(lireAllure("0:00")).toBeNull();
    expect(lireAllure("abc")).toBeNull();
  });
});
