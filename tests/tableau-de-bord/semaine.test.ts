import { describe, expect, it } from "vitest";
import { minuitToronto } from "@/lib/dates";
import { bornesSemaine, dansSemaine, dernieresSemaines } from "@/lib/tableau-de-bord/semaine";

describe("minuit à Toronto", () => {
  it("heure normale (UTC−5) et heure avancée (UTC−4)", () => {
    expect(minuitToronto("2026-12-07").toISOString()).toBe("2026-12-07T05:00:00.000Z");
    expect(minuitToronto("2026-07-06").toISOString()).toBe("2026-07-06T04:00:00.000Z");
  });
  it("jours de changement d'heure (le changement a lieu à 2 h)", () => {
    expect(minuitToronto("2027-03-14").toISOString()).toBe("2027-03-14T05:00:00.000Z");
    expect(minuitToronto("2026-11-01").toISOString()).toBe("2026-11-01T04:00:00.000Z");
  });
});

describe("bornes de la semaine (lundi 00:00 → dimanche 23:59, Toronto)", () => {
  it("semaine d'hiver", () => {
    const b = bornesSemaine("2026-12-03"); // jeudi
    expect(b.lundi).toBe("2026-11-30");
    expect(b.dimanche).toBe("2026-12-06");
    expect(b.debut.toISOString()).toBe("2026-11-30T05:00:00.000Z");
    expect(b.fin.toISOString()).toBe("2026-12-07T04:59:59.999Z");
  });

  it("lundi et dimanche donnent la même semaine", () => {
    expect(bornesSemaine("2026-11-30").lundi).toBe("2026-11-30");
    expect(bornesSemaine("2026-12-06").lundi).toBe("2026-11-30");
    expect(bornesSemaine("2026-12-07").lundi).toBe("2026-12-07");
  });

  it("dimanche 23:59 est dedans, lundi 00:00 est dans la semaine suivante", () => {
    const b = bornesSemaine("2026-12-03");
    expect(dansSemaine(b, new Date("2026-12-07T04:59:00Z"))).toBe(true); // dim. 23 h 59 à Toronto
    expect(dansSemaine(b, new Date("2026-12-07T05:00:00Z"))).toBe(false); // lun. 00 h 00
    expect(dansSemaine(b, new Date("2026-11-30T05:00:00Z"))).toBe(true); // lun. 00 h 00
    expect(dansSemaine(b, new Date("2026-11-30T04:59:59Z"))).toBe(false); // dim. précédent 23 h 59
  });

  it("un instant UTC du lundi qui est encore dimanche soir à Toronto", () => {
    expect(bornesSemaine(new Date("2026-12-07T03:00:00Z")).lundi).toBe("2026-11-30");
    expect(bornesSemaine(new Date("2026-12-07T06:00:00Z")).lundi).toBe("2026-12-07");
  });

  it("semaine du passage à l'heure normale : 7 jours et 1 heure", () => {
    const b = bornesSemaine("2026-11-01"); // dimanche du changement
    expect(b.lundi).toBe("2026-10-26");
    expect(b.debut.toISOString()).toBe("2026-10-26T04:00:00.000Z");
    expect(b.fin.toISOString()).toBe("2026-11-02T04:59:59.999Z");
    expect((b.fin.getTime() + 1 - b.debut.getTime()) / 3_600_000).toBe(169);
  });

  it("semaine du passage à l'heure avancée : 7 jours moins 1 heure", () => {
    const b = bornesSemaine("2027-03-10");
    expect(b.debut.toISOString()).toBe("2027-03-08T05:00:00.000Z");
    expect(b.fin.toISOString()).toBe("2027-03-15T03:59:59.999Z");
    expect((b.fin.getTime() + 1 - b.debut.getTime()) / 3_600_000).toBe(167);
  });
});

describe("8 dernières semaines", () => {
  it("lundis, la semaine en cours en dernier", () => {
    const s = dernieresSemaines("2026-12-03", 8);
    expect(s).toHaveLength(8);
    expect(s[0]).toBe("2026-10-12");
    expect(s[7]).toBe("2026-11-30");
  });
});
