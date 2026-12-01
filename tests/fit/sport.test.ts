import { describe, expect, it } from "vitest";
import { libelleSport, sportDepuisFit, sportDesSeuils } from "@/lib/fit/sport";

describe("sportDepuisFit", () => {
  it.each([
    ["running", "generic", "course", null],
    ["running", "treadmill", "course", null],
    ["running", "trail", "trail", null],
    ["cycling", "road", "velo_route", null],
    ["cycling", "generic", "velo_route", null],
    ["cycling", "indoorCycling", "home_trainer", null],
    ["cycling", "virtualActivity", "home_trainer", null],
    ["swimming", "lapSwimming", "natation", "piscine"],
    ["swimming", "openWater", "natation", "eau_libre"],
    ["swimming", "generic", "natation", null],
    ["training", "strengthTraining", "musculation", null],
    ["training", "cardioTraining", "autre", null],
    ["hiking", "generic", "randonnee", null],
    ["walking", "generic", "autre", null],
    [undefined, undefined, "autre", null],
  ])("%s / %s → %s", (sport, sous, attendu, sousAttendu) => {
    expect(sportDepuisFit(sport, sous)).toEqual({ sport: attendu, sousSport: sousAttendu });
  });
});

describe("sportDesSeuils", () => {
  it("vélo route et home-trainer partagent les seuils vélo", () => {
    expect(sportDesSeuils("velo_route")).toBe("velo");
    expect(sportDesSeuils("home_trainer")).toBe("velo");
  });
  it("trail a ses propres seuils", () => {
    expect(sportDesSeuils("trail")).toBe("trail");
  });
  it("musculation et autre : aucun seuil", () => {
    expect(sportDesSeuils("musculation")).toBeNull();
    expect(sportDesSeuils("autre")).toBeNull();
  });
});

describe("libelleSport", () => {
  it("ajoute le type de natation", () => {
    expect(libelleSport("natation", "eau_libre")).toBe("Natation (eau libre)");
    expect(libelleSport("home_trainer", null)).toBe("Vélo (home-trainer)");
  });
});
