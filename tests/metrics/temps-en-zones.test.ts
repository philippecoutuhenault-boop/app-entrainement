import { describe, expect, it } from "vitest";
import { intervallesChrono } from "@/lib/fit/chrono";
import { decoderFit } from "@/lib/fit/decodage";
import { fluxDepuisRecords } from "@/lib/fit/flux";
import { resumeDepuisFit } from "@/lib/fit/resume";
import { tempsEnZones, zoneDe } from "@/lib/metrics/temps-en-zones";
import { zonesFc } from "@/lib/metrics/zones";
import { lireFixture } from "../fit/reference";

// Zones FC course de docs/SPEC.md : Z1 120–139, Z2 140–160, Z3 161–174, Z4 175–182, Z5 183–198.
const zones = zonesFc(160, 180, 198);
const debut = new Date("2026-11-28T12:00:00Z");
const a = (s: number) => new Date(debut.getTime() + s * 1000);

describe("zoneDe", () => {
  it.each([
    [90, 1], // sous Z1 → Z1
    [120, 1],
    [139, 1],
    [140, 2],
    [160, 2],
    [161, 3],
    [175, 4],
    [182, 4],
    [183, 5],
    [205, 5], // au-dessus de la FC max → Z5
  ])("%i bpm → Z%i", (fc, z) => {
    expect(zoneDe(fc, zones)).toBe(z);
  });
});

describe("tempsEnZones", () => {
  it("chaque échantillon vaut le temps jusqu'au suivant", () => {
    const r = tempsEnZones(
      [
        { t: 0, fc: 130 },
        { t: 10, fc: 150 },
        { t: 15, fc: 185 },
      ],
      [{ debut: 0, fin: 20 }],
      20,
      zones,
    );
    expect(r).toEqual({ fc: { 1: 10, 2: 5, 3: 0, 4: 0, 5: 5 }, avec_signal: 20, sans_signal: 0 });
  });

  it("exclut les pauses et compte à part les secondes sans FC", () => {
    const r = tempsEnZones(
      [
        { t: 0, fc: 150 },
        { t: 10, fc: null },
        { t: 20, fc: 150 },
        { t: 30, fc: 150 },
      ],
      [
        { debut: 0, fin: 15 },
        { debut: 25, fin: 40 },
      ],
      40,
      zones,
    );
    // 150 bpm : 0–10 et 25–40 (pause 15–25 exclue); sans FC : 10–15.
    expect(r.fc!["2"]).toBe(25);
    expect(r.sans_signal).toBe(5);
    expect(r.avec_signal).toBe(25);
  });

  it("natation sans FC ni zones : aucune zone, pas d'erreur", () => {
    const r = tempsEnZones(
      [
        { t: 0, fc: null },
        { t: 30, fc: null },
      ],
      [{ debut: 0, fin: 60 }],
      60,
      [],
    );
    expect(r).toEqual({ fc: null, avec_signal: 0, sans_signal: 60 });
  });
});

describe("intervallesChrono", () => {
  const ev = (s: number, eventType: string) => ({ timestamp: a(s), event: "timer", eventType });

  it("start / stopAll / start → deux intervalles", () => {
    expect(
      intervallesChrono([ev(0, "start"), ev(100, "stopAll"), ev(130, "start"), ev(200, "stopAll")], debut, 200),
    ).toEqual([
      { debut: 0, fin: 100 },
      { debut: 130, fin: 200 },
    ]);
  });

  it("sans événement de chrono : toute l'activité", () => {
    expect(intervallesChrono([], debut, 50)).toEqual([{ debut: 0, fin: 50 }]);
  });

  it("ignore les autres événements et ferme à la fin", () => {
    expect(
      intervallesChrono(
        [ev(0, "start"), { timestamp: a(5), event: "speedHighAlert", eventType: "stop" }],
        debut,
        60,
      ),
    ).toEqual([{ debut: 0, fin: 60 }]);
  });
});

describe.each(["course-2026-11-19.fit", "course-2026-11-26.fit", "course-2026-11-29.fit", "velo-2026-11-28.fit"])(
  "fixture %s",
  (fichier) => {
    const m = decoderFit(lireFixture(fichier));
    const resume = resumeDepuisFit(m);
    const flux = fluxDepuisRecords(m.records, resume.debut);
    const actifs = intervallesChrono(m.evenements, resume.debut, resume.dureeEcouleeS);
    const r = tempsEnZones(
      flux.temps.map((t, i) => ({ t, fc: flux.fc[i]! })),
      actifs,
      resume.dureeEcouleeS,
      zones,
    );
    const somme = Object.values(r.fc!).reduce((x, y) => x + y, 0);

    it("total des zones = durée avec signal FC", () => {
      expect(Math.abs(somme - r.avec_signal)).toBeLessThanOrEqual(2);
    });

    it("avec + sans signal = durée du chrono (à 0,5 % près)", () => {
      expect(Math.abs(r.avec_signal + r.sans_signal - resume.dureeS) / resume.dureeS).toBeLessThan(0.005);
    });
  },
);
