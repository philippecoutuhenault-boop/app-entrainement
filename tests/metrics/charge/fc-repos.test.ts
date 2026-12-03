import { describe, expect, it } from "vitest";
import { fcReposA } from "@/lib/metrics/charge/fc-repos";

describe("FC au repos à une date", () => {
  const jours = [
    { date: "2026-11-01", fcRepos: 50 },
    { date: "2026-11-10", fcRepos: 46 },
    { date: "2026-11-20", fcRepos: null },
    { date: "2026-11-21", fcRepos: 48 },
  ];
  it("celle du jour", () => expect(fcReposA(jours, "2026-11-21")).toBe(48));
  it("sinon la moyenne des 30 jours précédents", () => expect(fcReposA(jours, "2026-11-20")).toBe(48));
  it("fenêtre de 30 jours", () => expect(fcReposA(jours, "2026-12-05")).toBe(47));
  it("futur : dernière moyenne 30 jours connue", () => expect(fcReposA(jours, "2027-03-01")).toBeCloseTo(48, 9));
  it("aucune donnée → null", () => {
    expect(fcReposA([], "2026-11-21")).toBeNull();
    expect(fcReposA(jours, "2026-10-01")).toBeNull();
  });
});
