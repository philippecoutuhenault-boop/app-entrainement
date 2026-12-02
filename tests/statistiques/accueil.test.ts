import { describe, expect, it } from "vitest";
import {
  coursesAVenir,
  libelleCompteARebours,
  libelleDateCourse,
  semainesAvant,
} from "@/lib/courses/compte-a-rebours";
import { semaineEnCours } from "@/lib/statistiques/semaine";

describe("comptes à rebours", () => {
  it("en semaines entières", () => {
    expect(semainesAvant("2027-03-06", "2026-12-02")).toBe(13); // 94 jours
    expect(libelleCompteARebours("2027-03-06", "2026-12-02")).toBe("dans 13 semaines");
    expect(libelleCompteARebours("2026-12-09", "2026-12-02")).toBe("dans 1 semaine");
  });
  it("dernière semaine, demain, aujourd'hui, passée", () => {
    expect(libelleCompteARebours("2026-12-08", "2026-12-02")).toBe("dans 6 jours");
    expect(libelleCompteARebours("2026-12-03", "2026-12-02")).toBe("demain");
    expect(libelleCompteARebours("2026-12-02", "2026-12-02")).toBe("aujourd'hui");
    expect(libelleCompteARebours("2026-12-01", "2026-12-02")).toBeNull();
  });
  it("date approximative et tri des courses à venir", () => {
    expect(libelleDateCourse({ date: "2027-06-27", dateApproximative: true })).toBe("vers le 2027-06-27");
    expect(libelleDateCourse({ date: "2027-03-06", dateApproximative: false })).toBe("2027-03-06");
    const c = coursesAVenir([{ date: "2027-05-01" }, { date: "2026-11-01" }, { date: "2027-03-06" }], "2026-12-02");
    expect(c.map((x) => x.date)).toEqual(["2027-03-06", "2027-05-01"]);
  });
});

describe("semaine en cours", () => {
  const a = (iso: string, sport: "course" | "velo_route", dureeS: number) => ({
    debut: new Date(iso),
    sport,
    dureeS,
    distanceM: 1000,
    deniveleM: 10,
    tempsParZone: null,
  });

  it("du lundi au dimanche, par sport et au total", () => {
    const s = semaineEnCours(
      [
        a("2026-11-30T12:00:00Z", "course", 3600),
        a("2026-12-01T12:00:00Z", "velo_route", 7200),
        a("2026-12-02T12:00:00Z", "course", 1800),
        a("2026-11-29T12:00:00Z", "course", 9999), // semaine précédente
      ],
      "2026-12-02",
    );
    expect([s.debut, s.fin]).toEqual(["2026-11-30", "2026-12-06"]);
    expect(s.parSport.map((p) => [p.sport, p.totaux.dureeS])).toEqual([
      ["course", 5400],
      ["velo_route", 7200],
    ]);
    expect(s.total.dureeS).toBe(12_600);
  });

  it("semaine vide", () => {
    const s = semaineEnCours([], "2026-12-02");
    expect(s.parSport).toEqual([]);
    expect(s.total.nbActivites).toBe(0);
  });
});
