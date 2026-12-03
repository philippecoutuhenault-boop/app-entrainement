import { describe, expect, it } from "vitest";
import { chargeTotale, ecartSigne, entier, heuresMinutes, minutes, ratio } from "@/lib/tableau-de-bord/affichage";

describe("Textes du tableau de bord", () => {
  it("entiers et écarts signés", () => {
    expect(entier(-12.4)).toBe("−12");
    expect(entier(-0.4)).toBe("0");
    expect(entier(1234)).toMatch(/^1\s234$/);
    expect(ecartSigne({ valeur: 3.3 })).toBe("+3,3");
    expect(ecartSigne({ valeur: -5 })).toBe("−5,0");
    expect(ecartSigne({ valeur: 0 })).toBe("0,0");
  });
  it("ratios, charges, durées", () => {
    expect(ratio(1.234)).toBe("1,23");
    expect(ratio(null)).toBe("—");
    expect(chargeTotale(312.4, 0)).toBe("312");
    expect(chargeTotale(312.4, 2)).toBe("≥ 312");
    expect(heuresMinutes(5.34)).toBe("5 h 20");
    expect(minutes(45)).toBe("45 min");
    expect(minutes(80)).toBe("1 h 20");
  });
});
