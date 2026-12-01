import { describe, expect, it } from "vitest";
import { activitesDeLaListe, anonymiser, estChampPosition, nomFichier, texteCorps } from "@/lib/garmin/affichage";

describe("activitesDeLaListe", () => {
  it("lit activityId, activityName et startTimeLocal", () => {
    expect(
      activitesDeLaListe([
        { activityId: 21458963210, activityName: "Course", startTimeLocal: "2026-11-29 07:02:11" },
        { activityId: "42" },
        { autre: 1 },
        null,
      ]),
    ).toEqual([
      { id: "21458963210", nom: "Course", debut: "2026-11-29 07:02:11" },
      { id: "42", nom: "Activité", debut: null },
    ]);
  });
  it("accepte aussi { activityList: [...] }; format inattendu → liste vide", () => {
    expect(activitesDeLaListe({ activityList: [{ activityId: 1 }] })).toHaveLength(1);
    expect(activitesDeLaListe({ x: 1 })).toEqual([]);
    expect(activitesDeLaListe("texte")).toEqual([]);
  });
});

describe("texteCorps", () => {
  it("JSON indenté, texte brut, vide, binaire", () => {
    expect(texteCorps({ type: "json", valeur: { a: 1 } })).toBe('{\n  "a": 1\n}');
    expect(texteCorps({ type: "texte", valeur: "x" })).toBe("x");
    expect(texteCorps({ type: "vide" })).toBe("(réponse vide)");
    expect(texteCorps({ type: "binaire", base64: "", taille: 1234 })).toMatch(/^\(fichier binaire, 1\s234 octets\)$/);
  });
});

describe("nomFichier", () => {
  it("nomme d'après le service et la fin du chemin", () => {
    expect(
      nomFichier(
        "https://personal.connectapi.garmin.com/hrv-service/hrv/daily/2026-11-29/2026-12-01",
        { type: "json", valeur: [] },
        "20261201-0702",
      ),
    ).toBe("garmin-hrv-2026-12-01-20261201-0702.json");
    expect(
      nomFichier(
        "https://personal.connectapi.garmin.com/download-service/files/activity/123",
        { type: "binaire", base64: "", taille: 1 },
        "t",
      ),
    ).toBe("garmin-download-123-t.zip");
  });
});

describe("anonymiser", () => {
  it("retire les noms exacts, les fins en Latitude/Longitude, et Position/Polyline", () => {
    for (const nom of [
      "lat",
      "lon",
      "lng",
      "latitude",
      "longitude",
      "Latitude",
      "startLatitude",
      "endLongitude",
      "maxLatitude",
      "geoPositions",
      "positionLat",
      "geoPolylineDTO",
      "polyline",
    ]) {
      expect(estChampPosition(nom), nom).toBe(true);
    }
  });

  it("garde les champs qui contiennent seulement « lat » ou « lon »", () => {
    for (const nom of [
      "calculatedRestingHeartRate",
      "accumulatedStress",
      "relativeEffort",
      "platform",
      "longestStreak",
      "latestSpo2",
      "lonely",
      "latitudeSource",
      "activityId",
      "averageHR",
    ]) {
      expect(estChampPosition(nom), nom).toBe(false);
    }
  });

  it("retire les champs de position à toute profondeur, garde le reste", () => {
    const brut = {
      activityId: 1,
      startLatitude: 45.5,
      startLongitude: -73.6,
      calculatedRestingHeartRate: 42,
      summary: { distance: 10000, points: [{ lat: 45.5, lon: -73.6, lng: -73.6, time: 1 }] },
      geoPolylineDTO: { polyline: [] },
      geoPositions: [[45.5, -73.6]],
      laps: [{ endLatitude: 45.6, averageHR: 150 }],
      nom: null,
    };
    expect(anonymiser(brut)).toEqual({
      activityId: 1,
      calculatedRestingHeartRate: 42,
      summary: { distance: 10000, points: [{ time: 1 }] },
      laps: [{ averageHR: 150 }],
      nom: null,
    });
  });

  it("ne modifie pas l'original et laisse les valeurs simples intactes", () => {
    const brut = { latitude: 1, a: [1, "x"] };
    anonymiser(brut);
    expect(brut).toEqual({ latitude: 1, a: [1, "x"] });
    expect(anonymiser(3)).toBe(3);
    expect(anonymiser([{ lat: 1 }])).toEqual([{}]);
  });
});
