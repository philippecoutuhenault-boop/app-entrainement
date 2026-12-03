import { describe, expect, it } from "vitest";
import { calculerChargeActivite, type EntreeCharge } from "@/lib/metrics/charge/methode";
import type { ValeursSeuil } from "@/lib/metrics/zones";

const COURSE: ValeursSeuil = { fcMax: 198, lt1Fc: 160, lt2Fc: 180, lt1Kmh: 14, lt2Kmh: 17, ftpW: null, cssS100m: null };
const VELO: ValeursSeuil = { fcMax: 198, lt1Fc: 152, lt2Fc: 172, lt1Kmh: null, lt2Kmh: null, ftpW: 287, cssS100m: null };
const NATATION: ValeursSeuil = { fcMax: null, lt1Fc: null, lt2Fc: null, lt1Kmh: null, lt2Kmh: null, ftpW: null, cssS100m: 90 };

const t = Array.from({ length: 3600 }, (_, i) => i);
const plein = (v: number | null) => t.map(() => v);

const base = (e: Partial<EntreeCharge>): EntreeCharge => ({
  sport: "course",
  sousSport: null,
  dureeS: 3600,
  distanceM: null,
  fcMoy: null,
  puissanceNorm: null,
  flux: null,
  seuil: COURSE,
  seuilCourse: COURSE,
  fcRepos: 49,
  ...e,
});

describe("Choix de la méthode", () => {
  it("vélo : puissance d'abord (flux)", () => {
    const r = calculerChargeActivite(
      base({ sport: "velo_route", seuil: VELO, flux: { temps: t, fc: plein(150), vitesse: null, puissance: plein(287) } }),
    );
    expect(r).toEqual({ charge: 100, methode: "puissance", source: "flux" });
  });

  it("home-trainer sans flux : NP du résumé", () => {
    const r = calculerChargeActivite(base({ sport: "home_trainer", seuil: VELO, puissanceNorm: 215 }));
    expect(r.methode).toBe("puissance");
    expect(r.source).toBe("resume");
    expect(r.charge).toBeCloseTo(56.1, 0);
  });

  it("vélo sans puissance : FC avec les seuils vélo", () => {
    const r = calculerChargeActivite(
      base({ sport: "velo_route", seuil: VELO, flux: { temps: t, fc: plein(172), vitesse: plein(8), puissance: plein(null) } }),
    );
    expect(r.methode).toBe("fc");
    expect(r.charge).toBeCloseTo(100, 0);
  });

  it("course sur route ou tapis : allure", () => {
    const flux = { temps: t, fc: plein(150), vitesse: plein(14 / 3.6), puissance: null };
    expect(calculerChargeActivite(base({ flux })).methode).toBe("allure");
    const tapis = calculerChargeActivite(base({ sousSport: "tapis", distanceM: 14000 }));
    expect(tapis).toMatchObject({ methode: "allure", source: "resume" });
    expect(tapis.charge).toBeCloseTo(67.8, 0);
  });

  it("trail et randonnée : FC même avec une vitesse", () => {
    const flux = { temps: t, fc: plein(150), vitesse: plein(3), puissance: null };
    const r = calculerChargeActivite(base({ sport: "trail", flux }));
    expect(r.methode).toBe("fc");
    expect(Math.abs(r.charge! - 52.4)).toBeLessThanOrEqual(0.5);
    expect(calculerChargeActivite(base({ sport: "randonnee", fcMoy: 150 }))).toMatchObject({ methode: "fc", source: "resume" });
  });

  it("natation : CSS, sinon FC (seuils de course), sinon inconnue", () => {
    const css = calculerChargeActivite(base({ sport: "natation", seuil: NATATION, distanceM: 4000 }));
    expect(css.methode).toBe("natation");
    expect(css.charge).toBeCloseTo(100, 0);
    const sansCss = { ...NATATION, cssS100m: null };
    expect(calculerChargeActivite(base({ sport: "natation", seuil: sansCss, distanceM: 3000, fcMoy: 150 })).methode).toBe("fc");
    const inconnue = calculerChargeActivite(base({ sport: "natation", seuil: sansCss, distanceM: 3000 }));
    expect(inconnue).toEqual({ charge: null, methode: "inconnue", source: null });
  });

  it("musculation sans FC ni RPE : inconnue (jamais 0); avec RPE : session-RPE", () => {
    const sansRien = calculerChargeActivite(base({ sport: "musculation", seuil: null }));
    expect(sansRien.charge).toBeNull();
    expect(sansRien.methode).toBe("inconnue");
    expect(calculerChargeActivite(base({ sport: "musculation", seuil: null, rpe: 6 }))).toEqual({
      charge: 72,
      methode: "rpe",
      source: null,
    });
    expect(calculerChargeActivite(base({ sport: "musculation", seuil: null, fcMoy: 120 })).methode).toBe("fc");
  });

  it("FC sans FC au repos connue : passe au RPE, sinon inconnue", () => {
    expect(calculerChargeActivite(base({ sport: "trail", fcMoy: 150, fcRepos: null })).methode).toBe("inconnue");
  });

  it("seuil en vigueur : un autre LT2 donne une autre charge", () => {
    const ancien = { ...COURSE, lt2Kmh: 16 };
    const a = calculerChargeActivite(base({ distanceM: 16000, seuil: ancien }));
    expect(a.charge).toBeCloseTo(100, 0);
  });
});
