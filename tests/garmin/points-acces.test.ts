import { describe, expect, it } from "vitest";
import { aujourdhui } from "@/lib/dates";
import {
  cheminListeActivites,
  cheminsDiagnostic,
  decouperPeriode,
  estIdActivite,
  POINTS_ACCES,
  troisDerniersJours,
  TYPES_DIAGNOSTIC,
} from "@/lib/garmin/points-acces";

const periode = troisDerniersJours("2026-12-01");

describe("troisDerniersJours", () => {
  it("aujourd'hui et les 2 jours d'avant", () => {
    expect(periode).toEqual({ debut: "2026-11-29", fin: "2026-12-01" });
  });
  it("prend le jour de Toronto : à 23 h 30 le 30 novembre, il est déjà le 1er décembre en UTC", () => {
    expect(troisDerniersJours(aujourdhui(new Date("2026-12-01T04:30:00Z")))).toEqual({
      debut: "2026-11-28",
      fin: "2026-11-30",
    });
  });
});

describe("cheminsDiagnostic", () => {
  it("un libellé pour chaque type", () => {
    for (const t of TYPES_DIAGNOSTIC) expect(POINTS_ACCES[t].libelle).not.toBe("");
  });

  it("activités des 3 derniers jours", () => {
    expect(cheminsDiagnostic("activites", periode)).toEqual([
      "/activitylist-service/activities/search/activities?start=0&limit=20&startDate=2026-11-29&endDate=2026-12-01",
    ]);
  });

  it("santé : résumé, sommeil, VFC, Body Battery", () => {
    expect(cheminsDiagnostic("resume", periode)).toEqual([
      "/usersummary-service/v2/dailysummaries?startDate=2026-11-29&endDate=2026-12-01",
    ]);
    expect(cheminsDiagnostic("sommeil", periode)).toEqual([
      "/sleep-service/sleep/dailySleepSummariesByDate?startDate=2026-11-29&endDate=2026-12-01",
    ]);
    expect(cheminsDiagnostic("vfc", periode)).toEqual(["/hrv-service/hrv/daily/2026-11-29/2026-12-01"]);
    expect(cheminsDiagnostic("bodyBattery", periode)).toEqual([
      "/wellness-service/wellness/bodyBattery/reports/daily?startDate=2026-11-29&endDate=2026-12-01",
    ]);
  });

  it("FC au repos : un appel par jour", () => {
    expect(cheminsDiagnostic("fcRepos", periode)).toEqual([
      "/wellness-service/wellness/dailyHeartRate?date=2026-11-29",
      "/wellness-service/wellness/dailyHeartRate?date=2026-11-30",
      "/wellness-service/wellness/dailyHeartRate?date=2026-12-01",
    ]);
  });

  it("fichier .FIT : exige un identifiant d'activité numérique", () => {
    expect(cheminsDiagnostic("fit", periode, "21458963210")).toEqual([
      "/download-service/files/activity/21458963210",
    ]);
    expect(() => cheminsDiagnostic("fit", periode)).toThrow("Identifiant d'activité");
    expect(() => cheminsDiagnostic("fit", periode, "12/../x")).toThrow();
    expect(estIdActivite("123")).toBe(true);
    expect(estIdActivite("12a")).toBe(false);
  });
});

describe("cheminListeActivites", () => {
  it("page suivante : start avance", () => {
    expect(cheminListeActivites(periode, 20)).toBe(
      "/activitylist-service/activities/search/activities?start=20&limit=20&startDate=2026-11-29&endDate=2026-12-01",
    );
  });
});

describe("decouperPeriode", () => {
  it("tranches de 7 jours, de la plus récente à la plus ancienne", () => {
    expect(decouperPeriode("2026-11-10", "2026-12-01")).toEqual([
      { debut: "2026-11-25", fin: "2026-12-01" },
      { debut: "2026-11-18", fin: "2026-11-24" },
      { debut: "2026-11-11", fin: "2026-11-17" },
      { debut: "2026-11-10", fin: "2026-11-10" },
    ]);
  });
  it("un seul jour", () => {
    expect(decouperPeriode("2026-12-01", "2026-12-01")).toEqual([{ debut: "2026-12-01", fin: "2026-12-01" }]);
  });
  it("12 mois : 53 tranches sans trou ni chevauchement", () => {
    const t = decouperPeriode("2025-12-02", "2026-12-01");
    expect(t).toHaveLength(53);
    expect(t.at(-1)!.debut).toBe("2025-12-02");
    for (let i = 1; i < t.length; i++) expect(t[i]!.fin < t[i - 1]!.debut).toBe(true);
  });
  it("début après la fin : aucune tranche", () => {
    expect(decouperPeriode("2026-12-02", "2026-12-01")).toEqual([]);
  });
});
