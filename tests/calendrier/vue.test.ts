import { describe, expect, it } from "vitest";
import {
  deplacerCarte,
  dPlus,
  hm,
  kmCourt,
  lundisDe,
  prevuesDuJour,
  realiseesDuJour,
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
    });
    expect(r).toMatchObject({ jour: "2026-12-06", heure: "23 h 30" });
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
    });
    const [s1, s2] = totauxDesSemaines(["2026-11-30", "2026-12-07"], prevues, [realisee]);
    expect(s1!.prevu.total.nb).toBe(1);
    expect(s1!.realise.parSport).toEqual([{ sport: "trail", volume: { nb: 1, dureeS: 1800, distanceM: 5000, deniveleM: 200 } }]);
    expect(s2!.prevu.total.nb).toBe(1);
    expect(s2!.realise.total.nb).toBe(0);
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
