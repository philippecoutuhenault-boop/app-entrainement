import { describe, expect, it } from "vitest";
import { construireDailyMetrics, sportMetrique } from "@/lib/metrics/charge/quotidien";

describe("daily_metrics", () => {
  it("vélo route et home-trainer ensemble", () => {
    expect(sportMetrique("home_trainer")).toBe("velo");
    expect(sportMetrique("trail")).toBe("trail");
  });

  it("une ligne par jour et par sport, plus le total; jours de repos à 0", () => {
    const lignes = construireDailyMetrics(
      [
        { jour: "2026-11-01", sport: "course", charge: 100 },
        { jour: "2026-11-03", sport: "velo_route", charge: 50 },
        { jour: "2026-11-03", sport: "musculation", charge: null },
      ],
      "2026-11-04",
    );
    const total = lignes.filter((l) => l.sport === "total");
    expect(total.map((l) => l.date)).toEqual(["2026-11-01", "2026-11-02", "2026-11-03", "2026-11-04"]);
    expect(total.map((l) => l.charge)).toEqual([100, 0, 50, 0]);
    expect(total[2]!.nb_inconnues).toBe(1);
    expect(total[0]).toMatchObject({ ctl: 2.38, atl: 14.29, tsb: 0, acwr: null, monotonie: null });
    expect(new Set(lignes.map((l) => l.sport))).toEqual(new Set(["total", "course", "velo", "musculation"]));
    const muscu = lignes.filter((l) => l.sport === "musculation");
    expect(muscu.every((l) => l.charge === 0)).toBe(true);
  });

  it("ACWR et alerte sur un jeu de test (21 j à 50 puis 7 j à 100)", () => {
    const activites = Array.from({ length: 28 }, (_, i) => ({
      jour: `2026-10-${String(i + 1).padStart(2, "0")}`,
      sport: "course" as const,
      charge: i < 21 ? 50 : 100,
    }));
    const lignes = construireDailyMetrics(activites, "2026-10-28");
    const dernier = lignes.find((l) => l.sport === "total" && l.date === "2026-10-28")!;
    expect(dernier.acwr).toBe(1.6);
    expect(dernier.monotonie).toBeNull(); // 7 × 100 : écart-type nul
    expect(dernier.contrainte).toBeNull();
  });

  it("aucune activité → aucune ligne", () => {
    expect(construireDailyMetrics([], "2026-11-01")).toEqual([]);
  });
});
