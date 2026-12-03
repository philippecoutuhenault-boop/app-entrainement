import { describe, expect, it } from "vitest";
import {
  formaterAllureSaisie,
  formaterDistanceSaisie,
  formaterDureeCourte,
  formaterDureeSaisie,
  lireAllureKmh,
  lireDistance,
  lireDuree,
  lireEntier,
} from "@/lib/seances/saisie";

describe("lireDuree", () => {
  it.each([
    ["4", 240],
    ["90 min", 5400],
    ["4:30", 270],
    ["1:05:00", 3900],
    ["2 h", 7200],
    ["1 h 30", 5400],
    ["1h30", 5400],
    ["1,5h", 5400],
    ["45 s", 45],
  ])("« %s » → %i s", (texte, s) => {
    expect(lireDuree(texte)).toBe(s);
  });

  it.each(["", "0", "abc", "4:75", "-3", "25 h"])("« %s » → null", (texte) => {
    expect(lireDuree(texte)).toBeNull();
  });
});

describe("affichage des durées", () => {
  it("champ : m:ss sous l'heure, h:mm:ss au-delà; lisible : « 1 h 05 », « 4 min 30 s »", () => {
    expect(formaterDureeSaisie(270)).toBe("4:30");
    expect(formaterDureeSaisie(3900)).toBe("1:05:00");
    expect(lireDuree(formaterDureeSaisie(3900))).toBe(3900);
    expect(formaterDureeCourte(3900)).toBe("1 h 05");
    expect(formaterDureeCourte(270)).toBe("4 min 30 s");
    expect(formaterDureeCourte(2700)).toBe("45 min");
  });
});

describe("lireDistance", () => {
  it("km par défaut, virgule acceptée, « m » pour les mètres", () => {
    expect(lireDistance("10")).toBe(10000);
    expect(lireDistance("0,4")).toBe(400);
    expect(lireDistance("400 m")).toBe(400);
    expect(lireDistance("1,5 km")).toBe(1500);
    expect(lireDistance("x")).toBeNull();
    expect(lireDistance("0")).toBeNull();
  });

  it("affichage : « 400 m », « 1,5 »", () => {
    expect(formaterDistanceSaisie(400)).toBe("400 m");
    expect(formaterDistanceSaisie(1500)).toBe("1,5");
    expect(lireDistance(formaterDistanceSaisie(12345))).toBe(12350);
  });
});

describe("allure et entiers", () => {
  it("allure m:ss ↔ km/h", () => {
    expect(lireAllureKmh("3:32")).toBe(16.98);
    expect(lireAllureKmh("4:00")).toBe(15);
    expect(lireAllureKmh("4")).toBeNull();
    expect(formaterAllureSaisie(15)).toBe("4:00");
  });

  it("entier", () => {
    expect(lireEntier("175")).toBe(175);
    expect(lireEntier("x")).toBeNull();
  });
});
