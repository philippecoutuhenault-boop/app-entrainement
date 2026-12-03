import { describe, expect, it } from "vitest";
import {
  libelleActivite,
  libelleSeance,
  optionsActivites,
  optionsSeances,
  periodeAutour,
  texteLiaison,
  type ActiviteOption,
  type SeanceOption,
} from "@/lib/liaison/options";

const seance = (id: string, date: string, sport: SeanceOption["sport"] = "course"): SeanceOption => ({
  id,
  date,
  ordre: 0,
  titre: `Séance ${id}`,
  sport,
  dureeS: 3600,
});

const activite = (id: string, debut: string, autres: Partial<ActiviteOption> = {}): ActiviteOption => ({
  id,
  debut: new Date(debut),
  sport: "course",
  sousSport: null,
  dureeS: 3600,
  seanceId: null,
  liaison: null,
  ...autres,
});

describe("liaison manuelle : choix proposés", () => {
  it("période de 3 jours de chaque côté", () => {
    expect(periodeAutour("2026-12-14")).toEqual({ debut: "2026-12-11", fin: "2026-12-17" });
  });

  it("libellés lisibles", () => {
    expect(libelleSeance(seance("a", "2026-12-14"))).toBe("2026-12-14 · Séance a (Course · 1 h 00)");
    // 2026-12-14 23:30 à Toronto.
    expect(libelleActivite(activite("x", "2026-12-15T04:30:00Z"))).toBe("2026-12-14 à 23 h 30 · Course · 1 h 00");
    expect(texteLiaison("auto")).toBe("liée automatiquement");
    expect(texteLiaison("manuel")).toBe("liée à la main");
  });

  it("séances : même jour d'abord, même famille d'abord, séance liée exclue, autre lien signalé", () => {
    const options = optionsSeances(
      { jour: "2026-12-14", sport: "trail", seanceId: "liee" },
      [
        seance("loin", "2026-12-16"),
        seance("velo", "2026-12-14", "velo_route"),
        seance("course", "2026-12-14"),
        seance("liee", "2026-12-14"),
        seance("prise", "2026-12-13"),
      ],
      new Map([["prise", "une autre activité"]]),
    );
    expect(options.map((o) => o.id)).toEqual(["course", "velo", "prise", "loin"]);
    expect(options.find((o) => o.id === "prise")!.note).toBe("liée à une autre activité");
    expect(options.find((o) => o.id === "course")!.note).toBeNull();
  });

  it("activités : jour de Toronto, activité liée exclue, lien vers une autre séance signalé", () => {
    const options = optionsActivites(
      { id: "s", date: "2026-12-14", sport: "course" },
      [
        activite("lendemain", "2026-12-15T12:00:00Z"),
        activite("soir", "2026-12-15T04:30:00Z"), // 23 h 30 le 14 à Toronto
        activite("deja", "2026-12-14T12:00:00Z", { seanceId: "s", liaison: "auto" }),
        activite("ailleurs", "2026-12-14T15:00:00Z", { seanceId: "autre", liaison: "manuel" }),
      ],
      new Map([["autre", "Fartlek"]]),
    );
    expect(options.map((o) => o.id)).toEqual(["ailleurs", "soir", "lendemain"]);
    expect(options[0]!.note).toBe("liée à « Fartlek »");
  });
});
