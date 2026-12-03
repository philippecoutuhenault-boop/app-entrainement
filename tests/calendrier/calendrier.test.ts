import { describe, expect, it } from "vitest";
import {
  bornesUtc,
  jourActivite,
  joursSemaine,
  lireParametresCalendrier,
  naviguer,
  nomJour,
  nomMois,
  periodeVue,
  semainesDuMois,
} from "@/lib/calendrier/semaines";
import { totauxSemaine, type ActiviteVolume, type SeancePrevueVolume } from "@/lib/calendrier/totaux";

describe("semaines du lundi au dimanche", () => {
  it("jours de la semaine d'un mercredi et d'un dimanche", () => {
    expect(joursSemaine("2026-12-02")).toEqual([
      "2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06",
    ]);
    expect(joursSemaine("2026-12-06")[0]).toBe("2026-11-30");
    expect(joursSemaine("2026-12-07")[0]).toBe("2026-12-07");
  });

  it("mois : semaines complètes, du lundi avant le 1er au dimanche après le dernier jour", () => {
    expect(semainesDuMois("2026-12-15")).toEqual(["2026-11-30", "2026-12-07", "2026-12-14", "2026-12-21", "2026-12-28"]);
    expect(periodeVue("mois", "2026-12-15")).toEqual({ debut: "2026-11-30", fin: "2027-01-03" });
    // Février 2027 commence un lundi et finit un dimanche : 4 semaines exactement.
    expect(semainesDuMois("2027-02-10")).toHaveLength(4);
  });

  it("navigation : semaine précédente / suivante, mois, jour", () => {
    expect(naviguer("semaine", "2026-12-03", 1)).toBe("2026-12-07");
    expect(naviguer("semaine", "2026-12-03", -1)).toBe("2026-11-23");
    expect(naviguer("mois", "2026-12-31", 1)).toBe("2027-01-01");
    expect(naviguer("jour", "2026-12-31", 1)).toBe("2027-01-01");
    expect(periodeVue("semaine", "2026-12-03")).toEqual({ debut: "2026-11-30", fin: "2026-12-06" });
  });

  it("paramètres d'URL invalides → semaine d'aujourd'hui", () => {
    expect(lireParametresCalendrier({ vue: "annee", date: "2026-02-30" }, "2026-12-03")).toEqual({
      vue: "semaine",
      date: "2026-12-03",
    });
    expect(lireParametresCalendrier({ vue: "mois", date: "2027-01-15" }, "2026-12-03")).toEqual({ vue: "mois", date: "2027-01-15" });
  });

  it("noms en français", () => {
    expect(nomJour("2026-12-07")).toBe("lun.");
    expect(nomJour("2026-12-06")).toBe("dim.");
    expect(nomMois("2027-08-01")).toBe("août 2027");
  });
});

describe("fuseau America/Toronto", () => {
  it("dimanche 23 h 30 à Toronto (04:30 UTC lundi) reste le dimanche", () => {
    expect(jourActivite(new Date("2026-12-07T04:30:00Z"))).toBe("2026-12-06");
  });

  it("changement d'heure : 1er novembre 2026 (EDT → EST) et 14 mars 2027 (EST → EDT)", () => {
    // 1er nov. 23 h 30 EST = 04:30 UTC le 2.
    expect(jourActivite(new Date("2026-11-02T04:30:00Z"))).toBe("2026-11-01");
    // 31 oct. 23 h 30 EDT = 03:30 UTC le 1er nov.
    expect(jourActivite(new Date("2026-11-01T03:30:00Z"))).toBe("2026-10-31");
    // 14 mars 23 h 30 EDT = 03:30 UTC le 15.
    expect(jourActivite(new Date("2027-03-15T03:30:00Z"))).toBe("2027-03-14");
  });

  it("bornes UTC avec un jour de marge", () => {
    expect(bornesUtc("2026-11-30", "2026-12-06")).toEqual({ de: "2026-11-29T00:00:00Z", a: "2026-12-08T00:00:00Z" });
  });
});

describe("totaux de la semaine (lundi → dimanche)", () => {
  const prevues: SeancePrevueVolume[] = [
    { date: "2026-11-29", sport: "course", dureeS: 3600, distanceM: 12000, deniveleM: 50 }, // dimanche d'avant : exclu
    { date: "2026-11-30", sport: "course", dureeS: 3000, distanceM: 10000, deniveleM: 40 }, // lundi : inclus
    { date: "2026-12-02", sport: "velo_route", dureeS: 5400, distanceM: null, deniveleM: null },
    { date: "2026-12-06", sport: "course", dureeS: 7200, distanceM: 25000, deniveleM: 200 }, // dimanche : inclus
    { date: "2026-12-07", sport: "course", dureeS: 1800, distanceM: 5000, deniveleM: 0 }, // lundi suivant : exclu
  ];
  const activites: ActiviteVolume[] = [
    // Dimanche 6 déc. 23 h 30 à Toronto = lundi 7 à 04:30 UTC : compte dans la semaine du 30 nov.
    { debut: new Date("2026-12-07T04:30:00Z"), sport: "course", dureeS: 3700, distanceM: 12500, deniveleM: 60 },
    // Lundi 30 nov. 00 h 30 à Toronto = 05:30 UTC.
    { debut: new Date("2026-11-30T05:30:00Z"), sport: "natation", dureeS: 2400, distanceM: 2000, deniveleM: null },
    // Dimanche 29 nov. 23 h 30 à Toronto = lundi 30 à 04:30 UTC : semaine précédente.
    { debut: new Date("2026-11-30T04:30:00Z"), sport: "course", dureeS: 999, distanceM: 999, deniveleM: 999 },
  ];

  it("prévu : lundi et dimanche inclus, par sport et au total", () => {
    const t = totauxSemaine("2026-12-03", prevues, activites);
    expect(t.lundi).toBe("2026-11-30");
    expect(t.prevu.total).toEqual({ nb: 3, dureeS: 15600, distanceM: 35000, deniveleM: 240, charge: 0, chargesIncompletes: 3 });
    expect(t.prevu.parSport.map((p) => p.sport)).toEqual(["course", "velo_route"]);
    expect(t.prevu.parSport[0]!.volume).toMatchObject({ nb: 2, dureeS: 10200, distanceM: 35000, deniveleM: 240 });
  });

  it("réalisé : classé au jour de Toronto", () => {
    const t = totauxSemaine("2026-12-06", prevues, activites);
    expect(t.realise.total).toMatchObject({ nb: 2, dureeS: 6100, distanceM: 14500, deniveleM: 60 });
    expect(t.realise.parSport.map((p) => p.sport)).toEqual(["course", "natation"]);
  });

  it("charge : somme des charges connues; inconnue jamais comptée comme 0", () => {
    const t = totauxSemaine(
      "2026-12-03",
      [
        { date: "2026-12-01", sport: "course", dureeS: 3600, distanceM: null, deniveleM: null, charge: 100 },
        { date: "2026-12-02", sport: "course", dureeS: 3600, distanceM: null, deniveleM: null, charge: null },
      ],
      [{ debut: new Date("2026-12-01T12:00:00Z"), sport: "musculation", dureeS: 3600, distanceM: null, deniveleM: null, charge: null }],
    );
    expect(t.prevu.total).toMatchObject({ charge: 100, chargesIncompletes: 1 });
    expect(t.realise.total).toMatchObject({ charge: 0, chargesIncompletes: 1 });
  });

  it("semaine vide : totaux à zéro", () => {
    const t = totauxSemaine("2027-01-20", prevues, activites);
    expect(t.prevu).toEqual({
      parSport: [],
      total: { nb: 0, dureeS: 0, distanceM: 0, deniveleM: 0, charge: 0, chargesIncompletes: 0 },
    });
    expect(t.realise.total.nb).toBe(0);
  });
});
