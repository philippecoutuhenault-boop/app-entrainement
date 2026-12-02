import { describe, expect, it } from "vitest";
import { libelleSport, origineFit, sportDepuisFit, sportDepuisGarmin, sportDesSeuils } from "@/lib/fit/sport";

describe("sportDepuisFit", () => {
  it.each([
    ["running", "generic", "course", null],
    ["running", "treadmill", "course", "tapis"],
    ["running", "indoorRunning", "course", "tapis"],
    ["running", "virtualActivity", "course", "virtuel"],
    ["running", "trail", "trail", null],
    ["cycling", "road", "velo_route", null],
    ["cycling", "generic", "velo_route", null],
    ["cycling", "indoorCycling", "home_trainer", null],
    ["cycling", "virtualActivity", "home_trainer", "virtuel"],
    ["cycling", "spin", "home_trainer", null],
    ["cycling", "mountain", "velo_route", null],
    ["fitnessEquipment", "treadmill", "course", "tapis"],
    ["fitnessEquipment", "indoorCycling", "home_trainer", null],
    ["fitnessEquipment", "elliptical", "autre", null],
    ["swimming", "lapSwimming", "natation", "piscine"],
    ["swimming", "openWater", "natation", "eau_libre"],
    ["swimming", "generic", "natation", null],
    ["training", "strengthTraining", "musculation", null],
    ["training", "cardioTraining", "autre", null],
    ["hiking", "generic", "randonnee", null],
    ["mountaineering", undefined, "randonnee", null],
    ["sportInconnuDuFutur", "x", "autre", null],
    ["walking", "generic", "autre", null],
    [undefined, undefined, "autre", null],
  ])("%s / %s → %s", (sport, sous, attendu, sousAttendu) => {
    expect(sportDepuisFit(sport, sous)).toEqual({ sport: attendu, sousSport: sousAttendu });
  });
});

describe("sportDepuisGarmin", () => {
  it.each([
    ["virtual_ride", "home_trainer", "virtuel"],
    ["virtual_run", "course", "virtuel"],
    ["indoor_cycling", "home_trainer", null],
    ["treadmill_running", "course", "tapis"],
    ["indoor_running", "course", "tapis"],
    ["running", "course", null],
    ["street_running", "course", null],
    ["trail_running", "trail", null],
    ["cycling", "velo_route", null],
    ["road_biking", "velo_route", null],
    ["mountain_biking", "velo_route", null],
    ["gravel_cycling", "velo_route", null],
    ["lap_swimming", "natation", "piscine"],
    ["open_water_swimming", "natation", "eau_libre"],
    ["strength_training", "musculation", null],
    ["hiking", "randonnee", null],
  ])("%s → %s / %s", (typeKey, sport, sousSport) => {
    expect(sportDepuisGarmin(typeKey)).toEqual({ sport, sousSport });
  });

  it("type inconnu ou absent : null (le .FIT décide, sinon « autre »)", () => {
    expect(sportDepuisGarmin("yoga")).toBeNull();
    expect(sportDepuisGarmin("toString")).toBeNull();
    expect(sportDepuisGarmin("")).toBeNull();
    expect(sportDepuisGarmin(undefined)).toBeNull();
  });
});

describe("origineFit", () => {
  it("garde le nom du .FIT, sans « generic »", () => {
    expect(origineFit("running", "virtualActivity")).toBe("running/virtualActivity");
    expect(origineFit("cycling", "generic")).toBe("cycling");
    expect(origineFit("cycling")).toBe("cycling");
    expect(origineFit(undefined, "x")).toBeNull();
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
  it("tapis et virtuel", () => {
    expect(libelleSport("course", "tapis")).toBe("Course (tapis)");
    expect(libelleSport("course", "virtuel")).toBe("Course (virtuel)");
    expect(libelleSport("home_trainer", "virtuel")).toBe("Vélo (home-trainer, virtuel)");
  });
});
