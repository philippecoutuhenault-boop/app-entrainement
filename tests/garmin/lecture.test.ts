import { describe, expect, it } from "vitest";
import { activitesDeLaListe, santeParJour } from "@/lib/garmin/lecture";
import { fixtures, ID_COURSE_29 } from "./fixtures";

describe("activitesDeLaListe (fixture réel)", () => {
  const liste = activitesDeLaListe(fixtures.activites());

  it("lit les 6 activités des 3 derniers jours", () => {
    expect(liste).toHaveLength(6);
    expect(liste.map((a) => a.type)).toEqual([
      "strength_training",
      "cycling",
      "cycling",
      "cycling",
      "cycling",
      "running",
    ]);
  });

  it("lit l'identifiant et le début GMT", () => {
    const course = liste.find((a) => a.idGarmin === ID_COURSE_29);
    expect(course?.debut.toISOString()).toBe("2026-11-29T18:42:34.000Z");
    expect(liste[0]?.debut.toISOString()).toBe("2026-12-01T19:18:32.000Z");
  });

  it("ignore les entrées illisibles", () => {
    expect(activitesDeLaListe({ erreur: 1 })).toEqual([]);
    expect(
      activitesDeLaListe([
        { activityId: "abc", startTimeGMT: "2026-12-01 10:00:00" },
        { activityId: 12, startTimeGMT: "pas une date" },
        { activityId: 13, beginTimestamp: 1796152712000 },
      ]),
    ).toEqual([{ idGarmin: "13", debut: new Date(1796152712000), type: "inconnu", nom: "" }]);
  });
});

describe("santeParJour (fixtures réels)", () => {
  const jours = santeParJour({ resume: fixtures.resume(), sommeil: fixtures.sommeil(), vfc: fixtures.vfc() });

  it("donne une ligne par jour, triée", () => {
    expect(jours.map((j) => j.date)).toEqual(["2026-11-29", "2026-11-30", "2026-12-01"]);
  });

  it("2026-11-29 : pas de sommeil ni de VFC de la nuit", () => {
    expect(jours[0]?.valeurs).toEqual({
      fc_repos: 49,
      stress_moy: 48,
      body_battery_max: 60,
      body_battery_min: 38,
    });
  });

  it("2026-11-30 : toutes les valeurs", () => {
    expect(jours[1]?.valeurs).toEqual({
      fc_repos: 43,
      stress_moy: 20,
      body_battery_max: 100,
      body_battery_min: 32,
      sommeil_duree_s: 26580,
      sommeil_score: 70,
      vfc_rmssd: 88,
    });
  });

  it("2026-12-01 : toutes les valeurs", () => {
    expect(jours[2]?.valeurs).toMatchObject({
      fc_repos: 41,
      stress_moy: 19,
      body_battery_max: 99,
      body_battery_min: 43,
      sommeil_duree_s: 24120,
      vfc_rmssd: 86,
    });
    expect(jours[2]?.valeurs.sommeil_score).toBeTypeOf("number");
  });

  it("ignore les valeurs négatives (pas de mesure) et hors bornes", () => {
    const r = santeParJour({
      resume: {
        data: [
          {
            calendarDate: "2026-12-02",
            heartRate: { restingValue: 0 },
            stress: { avgLevel: -1 },
            bodyBattery: { maxValue: -2, minValue: 150 },
          },
        ],
      },
    });
    expect(r).toEqual([]);
  });

  it("tolère des réponses absentes ou inattendues", () => {
    expect(santeParJour({})).toEqual([]);
    expect(santeParJour({ resume: "texte", sommeil: { a: 1 }, vfc: [] })).toEqual([]);
  });
});
