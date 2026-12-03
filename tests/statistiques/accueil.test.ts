import { describe, expect, it } from "vitest";
import {
  coursesAVenir,
  libelleCompteARebours,
  libelleDateCourse,
  semainesAvant,
} from "@/lib/courses/compte-a-rebours";
import { totauxSemaine } from "@/lib/calendrier/totaux";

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

describe("Étape TB : totaux de la semaine du lundi au dimanche (Toronto)", () => {
  const a = (iso: string, sport: "course" | "velo_route", dureeS: number, charge: number | null = 50) => ({
    debut: new Date(iso),
    sport,
    dureeS,
    distanceM: 1000,
    deniveleM: 10,
    charge,
  });

  it("égalent la somme des activités de ces 7 jours, bornes comprises", () => {
    const dedans = [
      a("2026-11-30T05:00:00Z", "course", 3600), // lundi 00 h 00 à Toronto
      a("2026-12-01T12:00:00Z", "velo_route", 7200, 90),
      a("2026-12-07T04:59:00Z", "course", 1800, null), // dimanche 23 h 59
    ];
    const dehors = [
      a("2026-11-30T04:59:00Z", "course", 9999), // dimanche précédent 23 h 59
      a("2026-12-07T05:00:00Z", "course", 9999), // lundi suivant 00 h 00
    ];
    const t = totauxSemaine("2026-12-03", [], [...dedans, ...dehors]);
    expect(t.lundi).toBe("2026-11-30");
    expect(t.realise.total.dureeS).toBe(dedans.reduce((s, x) => s + x.dureeS, 0));
    expect(t.realise.total.distanceM).toBe(3000);
    expect(t.realise.total.deniveleM).toBe(30);
    expect(t.realise.total.charge).toBe(140);
    expect(t.realise.total.chargesIncompletes).toBe(1);
    expect(t.realise.parSport.map((p) => [p.sport, p.volume.dureeS])).toEqual([
      ["course", 5400],
      ["velo_route", 7200],
    ]);
  });

  it("semaine vide", () => {
    const t = totauxSemaine("2026-12-02", [], []);
    expect(t.realise.parSport).toEqual([]);
    expect(t.realise.total.nb).toBe(0);
  });
});
