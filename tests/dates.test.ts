import { describe, expect, it } from "vitest";
import { ajouterJours, ajouterMois, aujourdhui, dateLocale, debutMois, debutSemaine, estDateValide, joursEntre } from "@/lib/dates";

describe("dates (America/Toronto)", () => {
  it("prend le jour local de Toronto, pas celui d'UTC", () => {
    // 2026-11-29 04:30 UTC = 2026-11-28 23:30 à Toronto (UTC−5 en hiver).
    expect(aujourdhui(new Date("2026-11-29T04:30:00Z"))).toBe("2026-11-28");
    expect(aujourdhui(new Date("2026-11-29T05:00:00Z"))).toBe("2026-11-29");
    // Été (UTC−4).
    expect(dateLocale(new Date("2026-07-01T03:59:00Z"))).toBe("2026-06-30");
  });

  it("valide le format AAAA-MM-JJ et le calendrier", () => {
    expect(estDateValide("2026-04-01")).toBe(true);
    expect(estDateValide("2028-02-29")).toBe(true);
    expect(estDateValide("2027-02-29")).toBe(false);
    expect(estDateValide("2026-4-1")).toBe(false);
    expect(estDateValide("")).toBe(false);
  });

  it("ajoute des jours et compte l'écart, à travers les mois et les années", () => {
    expect(ajouterJours("2026-12-01", -2)).toBe("2026-11-29");
    expect(ajouterJours("2026-12-31", 1)).toBe("2027-01-01");
    expect(ajouterJours("2028-02-28", 1)).toBe("2028-02-29");
    expect(joursEntre("2026-12-01", "2026-12-08")).toBe(7);
    expect(joursEntre("2026-12-08", "2026-12-01")).toBe(-7);
    // Changement d'heure (2027-03-14) sans effet : dates de calendrier.
    expect(joursEntre("2027-03-13", "2027-03-15")).toBe(2);
  });
});

describe("semaines et mois", () => {
  it("la semaine commence le lundi", () => {
    expect(debutSemaine("2026-11-30")).toBe("2026-11-30"); // lundi
    expect(debutSemaine("2026-12-06")).toBe("2026-11-30"); // dimanche
    expect(debutSemaine("2027-01-01")).toBe("2026-12-28"); // vendredi, à cheval sur l'année
  });
  it("début du mois et mois suivants", () => {
    expect(debutMois("2026-12-02")).toBe("2026-12-01");
    expect(ajouterMois("2026-12-15", 1)).toBe("2027-01-01");
    expect(ajouterMois("2026-01-31", -1)).toBe("2025-12-01");
  });
});
