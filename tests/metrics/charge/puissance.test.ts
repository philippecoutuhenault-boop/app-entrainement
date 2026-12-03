import { describe, expect, it } from "vitest";
import { puissanceNormalisee, tssPuissance } from "@/lib/metrics/charge/puissance";
import { moyenneNormalisee, serie1Hz } from "@/lib/metrics/charge/serie";
import { constant, TOLERANCE } from "./aide";

const FTP = 287;

describe("TSS puissance (FTP 287 W)", () => {
  it("1 h à NP 287 W → 100", () => {
    expect(tssPuissance(3600, 287, FTP)).toBeCloseTo(100, TOLERANCE);
  });
  it("1 h à NP 215 W → 56,1", () => {
    expect(Math.abs(tssPuissance(3600, 215, FTP) - 56.1)).toBeLessThanOrEqual(0.5);
  });
  it("2 h à NP 200 W → 97,1", () => {
    expect(Math.abs(tssPuissance(7200, 200, FTP) - 97.1)).toBeLessThanOrEqual(0.5);
  });
  it("valeurs nulles → 0", () => {
    expect(tssPuissance(3600, 0, FTP)).toBe(0);
    expect(tssPuissance(3600, 200, 0)).toBe(0);
  });
});

describe("Puissance normalisée (moyenne mobile 30 s)", () => {
  it("flux constant → NP = puissance", () => {
    const { temps, valeurs } = constant(3600, 215);
    expect(puissanceNormalisee(temps, valeurs)).toBeCloseTo(215, 6);
  });

  it("intervalles : NP plus haute que la moyenne", () => {
    const temps = Array.from({ length: 1200 }, (_, i) => i);
    const p = temps.map((t) => (Math.floor(t / 60) % 2 === 0 ? 350 : 150));
    const np = puissanceNormalisee(temps, p)!;
    expect(np).toBeGreaterThan(250);
    expect(np).toBeLessThan(350);
  });

  it("puissance absente → 0 W; moins de 30 s → null", () => {
    expect(serie1Hz([0, 1, 2], [100, null, 100], 0)).toEqual([100, 0, 100]);
    expect(puissanceNormalisee([0, 1], [100, 100])).toBeNull();
  });

  it("échantillons espacés remplis à 1 Hz; une pause (> 10 s) n'est pas remplie", () => {
    expect(serie1Hz([0, 3, 4], [100, 200, 300], 0)).toEqual([100, 100, 100, 200, 300]);
    expect(serie1Hz([0, 60], [100, 200], 0)).toEqual([100, 200]);
    expect(moyenneNormalisee(new Array(30).fill(100))).toBeCloseTo(100, 9);
  });
});
