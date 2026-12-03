import { describe, expect, it } from "vitest";
import { libelleSemainesEtJours } from "@/lib/courses/compte-a-rebours";
import {
  groupesPresents,
  historiqueSemaines,
  indicateursCharge,
  minutesParZone,
  type ActiviteSemaine,
} from "@/lib/tableau-de-bord/semaines";

const act = (a: Partial<ActiviteSemaine>): ActiviteSemaine => ({
  debut: new Date("2026-12-01T12:00:00Z"),
  sport: "course",
  dureeS: 3600,
  charge: 60,
  tempsParZone: null,
  ...a,
});
const zones = (fc: Record<string, number>, sans = 0) => ({ fc, avec_signal: Object.values(fc).reduce((a, b) => a + b, 0), sans_signal: sans });

describe("Temps par zone de la semaine", () => {
  it("additionne les minutes par zone du lundi au dimanche (Toronto)", () => {
    const m = minutesParZone(
      [
        act({ tempsParZone: zones({ "1": 600, "2": 2400, "3": 0, "4": 300, "5": 0 }, 120) }),
        act({ debut: new Date("2026-12-07T04:30:00Z"), tempsParZone: zones({ "1": 0, "2": 1800, "3": 600, "4": 0, "5": 90 }) }), // dim. 23 h 30
        act({ debut: new Date("2026-12-07T05:30:00Z"), tempsParZone: zones({ "1": 6000, "2": 0, "3": 0, "4": 0, "5": 0 }) }), // lundi suivant
        act({ sport: "musculation", dureeS: 1800, tempsParZone: null }),
      ],
      "2026-11-30",
    );
    expect(m.zones).toEqual({ 1: 10, 2: 70, 3: 10, 4: 5, 5: 2 });
    expect(m.total).toBe(97);
    expect(m.sansZone).toBe(32); // 2 min sans signal + 30 min de musculation
  });
});

describe("8 dernières semaines", () => {
  it("heures par groupe de sport et charge par semaine", () => {
    const s = historiqueSemaines(
      [
        act({ sport: "velo_route", dureeS: 5400, charge: 90 }),
        act({ sport: "home_trainer", dureeS: 3600, charge: null }),
        act({ debut: new Date("2026-11-24T12:00:00Z"), dureeS: 1800, charge: 30 }),
      ],
      ["2026-11-23", "2026-11-30"],
    );
    expect(s[0]).toMatchObject({ lundi: "2026-11-23", heuresTotal: 0.5, charge: 30, chargesInconnues: 0 });
    expect(s[0]!.heures.course).toBe(0.5);
    expect(s[1]).toMatchObject({ heuresTotal: 2.5, charge: 90, chargesInconnues: 1 });
    expect(s[1]!.heures.velo).toBe(2.5);
    expect(groupesPresents(s)).toEqual(["course", "velo"]);
  });
});

describe("ACWR et monotonie (7 derniers jours)", () => {
  it("dernière valeur, repères au-dessus de 1,5 et de 2,0", () => {
    const i = indicateursCharge(
      [
        { date: "2026-12-02", acwr: 1.2, monotonie: 1.1 },
        { date: "2026-12-03", acwr: 1.6, monotonie: 2.0 },
        { date: "2026-12-04", acwr: 9, monotonie: 9 },
      ],
      "2026-12-03",
    );
    expect(i).toEqual({ date: "2026-12-03", acwr: 1.6, monotonie: 2.0, acwrAuDessus: true, monotonieAuDessus: false });
  });
  it("valeurs non calculables", () => {
    expect(indicateursCharge([{ date: "2026-12-03", acwr: null, monotonie: null }], "2026-12-03")).toMatchObject({
      acwrAuDessus: false,
      monotonieAuDessus: false,
    });
    expect(indicateursCharge([], "2026-12-03")).toBeNull();
  });
});

describe("Compte à rebours en semaines et jours", () => {
  it("semaines et jours", () => {
    expect(libelleSemainesEtJours("2027-03-06", "2026-12-03")).toBe("dans 13 semaines et 2 jours"); // 93 jours
    expect(libelleSemainesEtJours("2026-12-10", "2026-12-03")).toBe("dans 1 semaine");
    expect(libelleSemainesEtJours("2026-12-11", "2026-12-03")).toBe("dans 1 semaine et 1 jour");
    expect(libelleSemainesEtJours("2026-12-08", "2026-12-03")).toBe("dans 5 jours");
    expect(libelleSemainesEtJours("2026-12-04", "2026-12-03")).toBe("demain");
    expect(libelleSemainesEtJours("2026-12-03", "2026-12-03")).toBe("aujourd'hui");
    expect(libelleSemainesEtJours("2026-12-02", "2026-12-03")).toBeNull();
  });
});
