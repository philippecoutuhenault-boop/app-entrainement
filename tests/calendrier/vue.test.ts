import { describe, expect, it } from "vitest";
import {
  deplacerCarte,
  dPlus,
  hm,
  kmCourt,
  lundisDe,
  prevuDe,
  prevuesDuJour,
  prevuesNonLiees,
  realiseesDuJour,
  textePrevu,
  totauxDesSemaines,
  versCarteRealisee,
  type CartePrevue,
} from "@/lib/calendrier/vue";

const carte = (id: string, date: string, ordre: number): CartePrevue => ({
  id,
  date,
  ordre,
  titre: id,
  sport: "course",
  sousSport: null,
  type: null,
  dureeS: 3600,
  distanceM: 10000,
  deniveleM: 100,
  charge: 60,
  chargePartielle: false,
});

describe("cartes du calendrier", () => {
  it("activité classée au jour de Toronto, avec l'heure locale", () => {
    const r = versCarteRealisee({
      id: "a",
      debut: new Date("2026-12-07T04:30:00Z"),
      sport: "course",
      sousSport: null,
      type: "endurance",
      dureeS: 3600,
      distanceM: 12000,
      deniveleM: null,
      charge: 64.2,
      methodeCharge: "allure",
      seanceId: null,
    });
    expect(r).toMatchObject({ jour: "2026-12-06", heure: "23 h 30", charge: 64.2, methodeCharge: "allure" });
    expect(realiseesDuJour([r], "2026-12-06")).toHaveLength(1);
    expect(realiseesDuJour([r], "2026-12-07")).toHaveLength(0);
  });

  it("prévues du jour dans l'ordre de la journée", () => {
    const cartes = [carte("b", "2026-12-08", 1), carte("a", "2026-12-08", 0), carte("c", "2026-12-09", 0)];
    expect(prevuesDuJour(cartes, "2026-12-08").map((c) => c.id)).toEqual(["a", "b"]);
  });

  it("déplacer : nouvelle date, en dernier ce jour-là", () => {
    const cartes = [carte("a", "2026-12-08", 0), carte("b", "2026-12-09", 0), carte("c", "2026-12-09", 3)];
    expect(deplacerCarte(cartes, "a", "2026-12-09").find((c) => c.id === "a")).toMatchObject({ date: "2026-12-09", ordre: 4 });
    expect(deplacerCarte(cartes, "a", "2026-12-10").find((c) => c.id === "a")!.ordre).toBe(0);
  });

  it("totaux de chaque semaine affichée (lundi → dimanche)", () => {
    const prevues = [carte("a", "2026-12-06", 0), carte("b", "2026-12-07", 0)];
    const realisee = versCarteRealisee({
      id: "r",
      debut: new Date("2026-12-07T04:30:00Z"),
      sport: "trail",
      sousSport: null,
      type: null,
      dureeS: 1800,
      distanceM: 5000,
      deniveleM: 200,
      charge: null,
      methodeCharge: "inconnue",
      seanceId: null,
    });
    const [s1, s2] = totauxDesSemaines(["2026-11-30", "2026-12-07"], prevues, [realisee]);
    expect(s1!.prevu.total.nb).toBe(1);
    expect(s1!.realise.parSport).toEqual([
      { sport: "trail", volume: { nb: 1, dureeS: 1800, distanceM: 5000, deniveleM: 200, charge: 0, chargesIncompletes: 1 } },
    ]);
    expect(s1!.prevu.total).toMatchObject({ charge: 60, chargesIncompletes: 0 });
    expect(s2!.prevu.total.nb).toBe(1);
    expect(s2!.realise.total.nb).toBe(0);
  });

  it("charge des totaux : prévue partielle et réalisée pas encore calculée comptées à part", () => {
    const prevues = [{ ...carte("a", "2026-12-08", 0), charge: 58.3, chargePartielle: true }, carte("b", "2026-12-09", 0)];
    const base = {
      sport: "course" as const,
      sousSport: null,
      type: null,
      dureeS: 3600,
      distanceM: 10000,
      deniveleM: null,
      seanceId: null,
    };
    const realisees = [
      versCarteRealisee({ ...base, id: "x", debut: new Date("2026-12-08T12:00:00Z"), charge: 70, methodeCharge: "fc" }),
      versCarteRealisee({ ...base, id: "y", debut: new Date("2026-12-09T12:00:00Z"), charge: 50, methodeCharge: null }),
    ];
    const [s] = totauxDesSemaines(["2026-12-07"], prevues, realisees);
    expect(s!.prevu.total).toMatchObject({ charge: 118.3, chargesIncompletes: 1 });
    expect(s!.realise.total).toMatchObject({ charge: 70, chargesIncompletes: 1 });
  });

  it("séance réalisée et liée : une seule carte, avec la mention « prévu », et la séance reste dans les totaux", () => {
    const seance = { ...carte("s", "2026-12-08", 0), dureeS: 3600, charge: 55 };
    const autre = carte("libre", "2026-12-08", 1);
    const realisee = versCarteRealisee(
      {
        id: "r",
        debut: new Date("2026-12-08T12:00:00Z"),
        sport: "course",
        sousSport: null,
        type: null,
        dureeS: 3500,
        distanceM: 10000,
        deniveleM: null,
        charge: 60,
        methodeCharge: "allure",
        seanceId: "s",
      },
      prevuDe(seance),
    );
    expect(realisee.prevu).toEqual({ seanceId: "s", dureeS: 3600, charge: 55, chargePartielle: false });
    expect(textePrevu(realisee.prevu!)).toBe("prévu : 1 h 00 · 55");
    // La séance liée n'a plus sa carte; la séance libre reste telle quelle.
    expect(prevuesNonLiees([seance, autre], [realisee]).map((c) => c.id)).toEqual(["libre"]);
    // Totaux : prévu et réalisé comptent toujours la séance liée.
    const [t] = totauxDesSemaines(["2026-12-07"], [seance, autre], [realisee]);
    expect(t!.prevu.total.nb).toBe(2);
    expect(t!.realise.total.nb).toBe(1);
  });

  it("mention « prévu » : charge partielle, inconnue ou durée absente", () => {
    expect(textePrevu({ seanceId: "s", dureeS: 5400, charge: 48.6, chargePartielle: true })).toBe("prévu : 1 h 30 · ≥ 49");
    expect(textePrevu({ seanceId: "s", dureeS: 2700, charge: null, chargePartielle: false })).toBe("prévu : 0 h 45");
    expect(textePrevu({ seanceId: "s", dureeS: null, charge: null, chargePartielle: false })).toBe("prévu : —");
    expect(prevuDe(undefined)).toBeNull();
  });

  it("lundis d'une période", () => {
    expect(lundisDe("2026-11-30", "2027-01-03")).toEqual(["2026-11-30", "2026-12-07", "2026-12-14", "2026-12-21", "2026-12-28"]);
    expect(lundisDe("2026-12-03", "2026-12-03")).toEqual(["2026-11-30"]);
  });

  it("formats compacts", () => {
    expect(hm(3900)).toBe("1:05");
    expect(hm(null)).toBe("—");
    expect(kmCourt(12345)).toBe("12,3 km");
    expect(dPlus(150.4)).toBe("150 m D+");
    expect(dPlus(0)).toBe("");
  });
});
