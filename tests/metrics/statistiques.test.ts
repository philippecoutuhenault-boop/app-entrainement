import { describe, expect, it } from "vitest";
import {
  agreger,
  clePeriode,
  formaterHeures,
  libellePeriode,
  periodesEntre,
  sommer,
  totauxDe,
  type ActiviteStat,
} from "@/lib/metrics/statistiques";

const zones = (z1: number, z2: number, z3: number, z4: number, z5: number, sans = 0) => ({
  fc: { "1": z1, "2": z2, "3": z3, "4": z4, "5": z5 },
  avec_signal: z1 + z2 + z3 + z4 + z5,
  sans_signal: sans,
});

const course: ActiviteStat = {
  debut: new Date("2026-11-30T12:00:00Z"), // lundi
  sport: "course",
  dureeS: 3600,
  distanceM: 12_000,
  deniveleM: 50,
  tempsParZone: zones(600, 2400, 500, 100, 0, 30),
};
const velo: ActiviteStat = {
  debut: new Date("2026-12-02T22:00:00Z"),
  sport: "velo_route",
  dureeS: 7200,
  distanceM: 60_000,
  deniveleM: 400,
  tempsParZone: zones(1000, 5000, 1200, 0, 0),
};
const natation: ActiviteStat = {
  debut: new Date("2026-12-03T11:00:00Z"),
  sport: "natation",
  dureeS: 1800,
  distanceM: 2000,
  deniveleM: null,
  tempsParZone: { fc: null, avec_signal: 1700, sans_signal: 100 },
};
/** Dimanche 2026-11-29 à 23 h 30 à Toronto = lundi 04 h 30 UTC : compte dans la semaine du 23 novembre. */
const dimancheSoir: ActiviteStat = {
  debut: new Date("2026-11-30T04:30:00Z"),
  sport: "course",
  dureeS: 1800,
  distanceM: 5000,
  deniveleM: 10,
  tempsParZone: null,
};

describe("périodes", () => {
  it("clé : lundi, 1er du mois, 1er janvier", () => {
    expect(clePeriode("2026-12-06", "semaine")).toBe("2026-11-30");
    expect(clePeriode("2026-12-06", "mois")).toBe("2026-12-01");
    expect(clePeriode("2026-12-06", "annee")).toBe("2026-01-01");
  });
  it("libellés", () => {
    expect(libellePeriode("2026-11-30", "semaine")).toBe("2026-11-30");
    expect(libellePeriode("2026-12-01", "mois")).toBe("2026-12");
    expect(libellePeriode("2026-01-01", "annee")).toBe("2026");
  });
  it("toutes les périodes d'un intervalle", () => {
    expect(periodesEntre("2026-11-20", "2026-12-02", "semaine")).toEqual(["2026-11-16", "2026-11-23", "2026-11-30"]);
    expect(periodesEntre("2026-11-20", "2027-01-02", "mois")).toEqual(["2026-11-01", "2026-12-01", "2027-01-01"]);
  });
});

describe("agreger", () => {
  const lignes = agreger([course, velo, natation, dimancheSoir], "semaine");

  it("semaine du lundi au dimanche, à l'heure de Toronto", () => {
    expect(lignes.map((l) => l.cle)).toEqual(["2026-11-30", "2026-11-23"]);
    expect(lignes[1]!.total).toMatchObject({ nbActivites: 1, dureeS: 1800, distanceM: 5000 });
  });

  it("total : heures, distance, D+ et zones cumulés", () => {
    const t = lignes[0]!.total;
    expect(t).toMatchObject({ nbActivites: 3, dureeS: 12_600, distanceM: 74_000, deniveleM: 450 });
    expect(t.zones).toEqual({ 1: 1600, 2: 7400, 3: 1700, 4: 100, 5: 0 });
  });

  it("le temps en zones égale le temps avec signal FC; la natation compte à part", () => {
    const t = lignes[0]!.total;
    const enZones = Object.values(t.zones).reduce((a, b) => a + b, 0);
    expect(enZones).toBe(course.tempsParZone!.avec_signal + velo.tempsParZone!.avec_signal);
    expect(t.sansZone).toBe(30 + 1800);
  });

  it("par sport", () => {
    expect(totauxDe(lignes[0]!, "course")).toMatchObject({ dureeS: 3600, distanceM: 12_000 });
    expect(totauxDe(lignes[0]!, "velo_route").zones[2]).toBe(5000);
    expect(totauxDe(lignes[0]!, "musculation").nbActivites).toBe(0);
    expect(totauxDe(lignes[0]!, null)).toBe(lignes[0]!.total);
  });

  it("par mois et par année", () => {
    const mois = agreger([course, velo, natation, dimancheSoir], "mois");
    expect(mois.map((l) => [l.cle, l.total.nbActivites])).toEqual([
      ["2026-12-01", 2],
      ["2026-11-01", 2],
    ]);
    expect(agreger([course, velo], "annee")[0]!.total.dureeS).toBe(10_800);
  });

  it("avec bornes : périodes vides présentes, activités hors bornes ignorées", () => {
    const l = agreger([course, dimancheSoir], "semaine", { debut: "2026-11-30", fin: "2026-12-20" });
    expect(l.map((x) => x.cle)).toEqual(["2026-12-14", "2026-12-07", "2026-11-30"]);
    expect(l[0]!.total.nbActivites).toBe(0);
    expect(l[2]!.total.nbActivites).toBe(1);
  });

  it("sans activité : aucune ligne", () => {
    expect(agreger([], "mois")).toEqual([]);
  });
});

describe("sommer et formaterHeures", () => {
  it("additionne les lignes", () => {
    const l = agreger([course, velo, dimancheSoir], "semaine");
    const s = sommer(l.map((x) => x.total));
    expect(s.dureeS).toBe(12_600);
    expect(s.zones[2]).toBe(7400);
  });
  it("heures à une décimale, virgule", () => {
    expect(formaterHeures(5400)).toBe("1,5");
    expect(formaterHeures(0)).toBe("0,0");
  });
});
