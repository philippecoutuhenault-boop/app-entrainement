import { describe, expect, it } from "vitest";
import { ajouterJours } from "@/lib/dates";
import { CONSTANTE_ATL, CONSTANTE_CTL, serieForme } from "@/lib/metrics/charge/forme";
import { projeterForme, type FormeReelle, type SeanceProjetee } from "@/lib/metrics/charge/projection";

const AUJ = "2026-12-03";

/** Série réelle construite avec les vraies équations, se terminant à « fin ». */
function reel(charges: number[], fin: string): FormeReelle[] {
  const f = serieForme(charges);
  return charges.map((c, i) => ({ date: ajouterJours(fin, i - charges.length + 1), charge: c, ...f[i]! }));
}

const seance = (date: string, charge: number | null, liee = false): SeanceProjetee => ({ date, charge, liee });

describe("Projection de 14 jours à partir des séances prévues", () => {
  it("sans séance prévue : la CTL et l'ATL décroissent selon les équations", () => {
    const r = reel(new Array(60).fill(60), AUJ);
    const p = projeterForme(r, [], AUJ);
    // Aujourd'hui recalculé depuis la veille avec la même charge réelle : identique au réel.
    expect(p.points[0]!.date).toBe(AUJ);
    expect(p.points[0]!.ctl).toBeCloseTo(r.at(-1)!.ctl, 10);
    expect(p.points).toHaveLength(15); // J0 à J14
    expect(p.points.at(-1)!.date).toBe("2026-12-17");
    const ctl0 = r.at(-1)!.ctl;
    const atl0 = r.at(-1)!.atl;
    expect(p.points[14]!.ctl).toBeCloseTo(ctl0 * (1 - 1 / CONSTANTE_CTL) ** 14, 8);
    expect(p.points[14]!.atl).toBeCloseTo(atl0 * (1 - 1 / CONSTANTE_ATL) ** 14, 8);
    // TSB du jour = CTL − ATL de la veille.
    expect(p.points[14]!.tsb).toBeCloseTo(p.points[13]!.ctl - p.points[13]!.atl, 10);
  });

  it("une séance prévue demain : calcul à la main", () => {
    const r: FormeReelle[] = [{ date: AUJ, charge: 0, ctl: 42, atl: 70, tsb: -20 }];
    const p = projeterForme(r, [seance("2026-12-04", 84)], AUJ);
    // Pas de veille connue : aujourd'hui repart de 0 (comme daily_metrics au premier jour).
    expect(p.depart).toBeNull();
    const demain = p.points.find((x) => x.date === "2026-12-04")!;
    expect(demain.charge).toBe(84);
    const j0 = p.points[0]!;
    expect(demain.ctl).toBeCloseTo(j0.ctl + (84 - j0.ctl) / 42, 10);
    expect(demain.atl).toBeCloseTo(j0.atl + (84 - j0.atl) / 7, 10);
  });

  it("repart des valeurs réelles d'hier quand aujourd'hui est connu", () => {
    const r: FormeReelle[] = [
      { date: "2026-12-02", charge: 50, ctl: 42, atl: 70, tsb: -20 },
      { date: AUJ, charge: 0, ctl: 41, atl: 60, tsb: -28 },
    ];
    const p = projeterForme(r, [], AUJ);
    expect(p.depart).toEqual({ date: "2026-12-02", ctl: 42, atl: 70 });
    expect(p.points[0]).toMatchObject({ date: AUJ, charge: 0, ctl: 41, atl: 60, tsb: -28 });
  });

  it("J0 : une séance d'aujourd'hui non liée s'ajoute à la charge réelle du jour", () => {
    const r: FormeReelle[] = [
      { date: "2026-12-02", charge: 0, ctl: 42, atl: 70, tsb: -20 },
      { date: AUJ, charge: 30, ctl: 0, atl: 0, tsb: 0 },
    ];
    const p = projeterForme(r, [seance(AUJ, 70)], AUJ);
    expect(p.points[0]!.charge).toBe(100);
    expect(p.points[0]!.ctl).toBeCloseTo(42 + (100 - 42) / 42, 10);
    expect(p.points[0]!.atl).toBeCloseTo(70 + (100 - 70) / 7, 10);
  });

  it("J0 : une séance liée ne compte pas en double (la charge réelle compte)", () => {
    const r: FormeReelle[] = [
      { date: "2026-12-02", charge: 0, ctl: 42, atl: 70, tsb: -20 },
      { date: AUJ, charge: 80, ctl: 0, atl: 0, tsb: 0 },
    ];
    const p = projeterForme(r, [seance(AUJ, 70, true)], AUJ);
    expect(p.points[0]!.charge).toBe(80);
  });

  it("une séance passée non liée n'est pas comptée; plusieurs séances du même jour s'additionnent", () => {
    const r = reel([50, 50], AUJ);
    const p = projeterForme(r, [seance("2026-12-01", 999), seance("2026-12-05", 40), seance("2026-12-05", 20)], AUJ);
    expect(p.points.find((x) => x.date === "2026-12-05")!.charge).toBe(60);
    expect(p.points.every((x) => x.date >= AUJ)).toBe(true);
  });

  it("charge prévue inconnue : comptée 0 et signalée", () => {
    const p = projeterForme(reel([50], AUJ), [seance("2026-12-06", null), seance("2026-12-30", null)], AUJ);
    expect(p.points.find((x) => x.date === "2026-12-06")!.charge).toBe(0);
    expect(p.seancesSansCharge).toBe(1); // le 30 est hors des 14 jours
  });

  it("daily_metrics pas encore prolongée : les jours manquants comptent 0 jusqu'à aujourd'hui", () => {
    const r: FormeReelle[] = [{ date: "2026-12-01", charge: 50, ctl: 42, atl: 70, tsb: -20 }];
    const p = projeterForme(r, [seance(AUJ, 35)], AUJ);
    expect(p.depart).toEqual({ date: "2026-12-01", ctl: 42, atl: 70 });
    expect(p.points[0]).toMatchObject({ date: "2026-12-02", charge: 0 });
    expect(p.points[1]).toMatchObject({ date: AUJ, charge: 35 });
    expect(p.points[0]!.ctl).toBeCloseTo(42 - 42 / 42, 10);
    expect(p.points.at(-1)!.date).toBe("2026-12-17");
  });

  it("sans aucune valeur réelle : part de 0", () => {
    const p = projeterForme([], [seance("2026-12-04", 70)], AUJ);
    expect(p.points[0]).toMatchObject({ date: AUJ, ctl: 0, atl: 0, tsb: 0 });
    expect(p.points[1]!.ctl).toBeCloseTo(70 / 42, 10);
  });
});
