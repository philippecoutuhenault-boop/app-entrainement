import { describe, expect, it } from "vitest";
import type { SportActivite } from "@/lib/fit/sport";
import {
  familleSport,
  lierAutomatiquement,
  type ActiviteALier,
  type SeanceALier,
} from "@/lib/metrics/liaison";

const act = (
  id: string,
  debut: string,
  sport: SportActivite = "course",
  dureeS = 3600,
  autres: Partial<ActiviteALier> = {},
): ActiviteALier => ({ id, debut: new Date(debut), sport, dureeS, seanceId: null, liaison: null, ...autres });

const seance = (
  id: string,
  date: string,
  sport: SportActivite = "course",
  dureeS: number | null = 3600,
  ordre = 0,
): SeanceALier => ({ id, date, sport, dureeS, ordre });

describe("famille de sport", () => {
  it("regroupe course et trail, vélo route et home-trainer, randonnée et autre", () => {
    expect(familleSport("trail")).toBe(familleSport("course"));
    expect(familleSport("home_trainer")).toBe(familleSport("velo_route"));
    expect(familleSport("randonnee")).toBe(familleSport("autre"));
    expect(familleSport("natation")).not.toBe(familleSport("course"));
    expect(familleSport("musculation")).not.toBe(familleSport("autre"));
  });
});

describe("liaison automatique", () => {
  it("lie une activité à la séance du même jour et du même sport", () => {
    const liens = lierAutomatiquement([act("a", "2026-12-14T12:00:00Z")], [seance("s", "2026-12-14")]);
    expect(liens).toEqual([{ activiteId: "a", seanceId: "s" }]);
  });

  it("ne lie pas une séance d'un autre jour", () => {
    expect(lierAutomatiquement([act("a", "2026-12-14T12:00:00Z")], [seance("s", "2026-12-15")])).toEqual([]);
  });

  it("respecte la famille de sport", () => {
    // Trail ↔ course, tapis (course + sous-sport) ↔ course, home-trainer ↔ vélo route.
    expect(lierAutomatiquement([act("a", "2026-12-14T12:00:00Z", "trail")], [seance("s", "2026-12-14", "course")])).toHaveLength(1);
    expect(lierAutomatiquement([act("a", "2026-12-14T12:00:00Z", "course")], [seance("s", "2026-12-14", "trail")])).toHaveLength(1);
    expect(
      lierAutomatiquement([act("a", "2026-12-14T12:00:00Z", "home_trainer")], [seance("s", "2026-12-14", "velo_route")]),
    ).toHaveLength(1);
    // Natation ≠ course; vélo ≠ course; musculation ≠ autre.
    expect(lierAutomatiquement([act("a", "2026-12-14T12:00:00Z", "natation")], [seance("s", "2026-12-14", "course")])).toEqual([]);
    expect(lierAutomatiquement([act("a", "2026-12-14T12:00:00Z", "velo_route")], [seance("s", "2026-12-14", "course")])).toEqual([]);
    expect(lierAutomatiquement([act("a", "2026-12-14T12:00:00Z", "musculation")], [seance("s", "2026-12-14", "autre")])).toEqual([]);
  });

  it("choisit, parmi plusieurs candidates, la durée prévue la plus proche", () => {
    const liens = lierAutomatiquement(
      [act("a", "2026-12-14T12:00:00Z", "course", 50 * 60)],
      [seance("s30", "2026-12-14", "course", 30 * 60, 0), seance("s60", "2026-12-14", "course", 60 * 60, 1)],
    );
    expect(liens).toEqual([{ activiteId: "a", seanceId: "s60" }]);
  });

  it("répartit deux activités sur deux séances par durée, pas par ordre d'arrivée", () => {
    const liens = lierAutomatiquement(
      [act("matin", "2026-12-14T12:00:00Z", "course", 45 * 60), act("soir", "2026-12-14T22:00:00Z", "course", 30 * 60)],
      [seance("s60", "2026-12-14", "course", 60 * 60, 0), seance("s30", "2026-12-14", "course", 30 * 60, 1)],
    );
    expect(liens).toContainEqual({ activiteId: "soir", seanceId: "s30" });
    expect(liens).toContainEqual({ activiteId: "matin", seanceId: "s60" });
  });

  it("une séance sans durée prévue passe après une séance avec durée", () => {
    const liens = lierAutomatiquement(
      [act("a", "2026-12-14T12:00:00Z", "course", 3 * 3600)],
      [seance("sans", "2026-12-14", "course", null, 0), seance("avec", "2026-12-14", "course", 30 * 60, 1)],
    );
    expect(liens).toEqual([{ activiteId: "a", seanceId: "avec" }]);
  });

  it("ne lie jamais deux activités à la même séance", () => {
    const liens = lierAutomatiquement(
      [act("a1", "2026-12-14T12:00:00Z"), act("a2", "2026-12-14T20:00:00Z")],
      [seance("s", "2026-12-14")],
    );
    expect(liens).toHaveLength(1);
    expect(liens[0]!.seanceId).toBe("s");
  });

  it("laisse une séance déjà liée à une autre activité", () => {
    const liens = lierAutomatiquement(
      [act("liee", "2026-12-14T12:00:00Z", "course", 3600, { seanceId: "s", liaison: "auto" }), act("nouvelle", "2026-12-14T20:00:00Z")],
      [seance("s", "2026-12-14")],
    );
    expect(liens).toEqual([]);
  });

  it("ne modifie jamais un lien existant ni une décision manuelle", () => {
    const seances = [seance("s1", "2026-12-14"), seance("s2", "2026-12-14")];
    // Liée automatiquement à s1 : pas reliée à s2.
    expect(lierAutomatiquement([act("a", "2026-12-14T12:00:00Z", "course", 3600, { seanceId: "s1", liaison: "auto" })], seances)).toEqual([]);
    // Liée à la main.
    expect(lierAutomatiquement([act("a", "2026-12-14T12:00:00Z", "course", 3600, { seanceId: "s1", liaison: "manuel" })], seances)).toEqual([]);
    // Déliée à la main : plus jamais reliée.
    expect(lierAutomatiquement([act("a", "2026-12-14T12:00:00Z", "course", 3600, { liaison: "manuel" })], seances)).toEqual([]);
  });

  it("une séance occupée par un lien manuel reste à cette activité", () => {
    const liens = lierAutomatiquement(
      [
        act("manuelle", "2026-12-13T12:00:00Z", "velo_route", 3600, { seanceId: "s", liaison: "manuel" }),
        act("autre", "2026-12-14T12:00:00Z"),
      ],
      [seance("s", "2026-12-14")],
    );
    expect(liens).toEqual([]);
  });
});

describe("liaison automatique : fuseau America/Toronto", () => {
  it("une activité à 23 h 30 en hiver (UTC−5) reste le bon jour", () => {
    // 2026-12-14 23:30 à Toronto = 2026-12-15 04:30 UTC.
    const a = act("a", "2026-12-15T04:30:00Z");
    expect(lierAutomatiquement([a], [seance("veille", "2026-12-14"), seance("lendemain", "2026-12-15")])).toEqual([
      { activiteId: "a", seanceId: "veille" },
    ]);
  });

  it("une activité à 23 h 30 en été (UTC−4) reste le bon jour", () => {
    // 2026-07-14 23:30 à Toronto = 2026-07-15 03:30 UTC.
    const a = act("a", "2026-07-15T03:30:00Z");
    expect(lierAutomatiquement([a], [seance("veille", "2026-07-14"), seance("lendemain", "2026-07-15")])).toEqual([
      { activiteId: "a", seanceId: "veille" },
    ]);
  });

  it("une activité à 0 h 15 compte pour le nouveau jour", () => {
    // 2026-12-15 00:15 à Toronto = 2026-12-15 05:15 UTC.
    expect(lierAutomatiquement([act("a", "2026-12-15T05:15:00Z")], [seance("s14", "2026-12-14"), seance("s15", "2026-12-15")])).toEqual([
      { activiteId: "a", seanceId: "s15" },
    ]);
  });
});
