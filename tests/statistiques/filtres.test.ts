import { describe, expect, it } from "vitest";
import { debutDouzeSemaines, debutVue, hrefFiltres, lireFiltres } from "@/lib/statistiques/filtres";

describe("filtres de la page Statistiques", () => {
  it("valeurs par défaut et valeurs inconnues", () => {
    expect(lireFiltres({})).toEqual({ granularite: "semaine", sport: null });
    expect(lireFiltres({ vue: "jour", sport: "golf" })).toEqual({ granularite: "semaine", sport: null });
    expect(lireFiltres({ vue: "mois", sport: ["trail", "course"] })).toEqual({ granularite: "mois", sport: "trail" });
  });
  it("liens", () => {
    expect(hrefFiltres({ granularite: "semaine", sport: null })).toBe("/statistiques");
    expect(hrefFiltres({ granularite: "annee", sport: "course" })).toBe("/statistiques?vue=annee&sport=course");
  });
  it("début de la vue", () => {
    // Mercredi 2026-12-02 : semaine du lundi 2026-11-30, 11 semaines avant.
    expect(debutDouzeSemaines("2026-12-02")).toBe("2026-09-14");
    expect(debutVue("mois", "2026-12-02")).toBe("2026-01-01");
    expect(debutVue("annee", "2026-12-02")).toBeNull();
  });
});
