import { describe, expect, it } from "vitest";
import {
  bornesZone,
  estimerSeance,
  milieuZone,
  vitesseCible,
  zoneDe,
} from "@/lib/metrics/seance-estimee";
import { zonesAllure, zonesFc, zonesPuissance } from "@/lib/metrics/zones";
import type { ZonesParType } from "@/lib/seuils/types";
import type { Etape, Structure } from "@/lib/seances/structure";

// Zones du test lactate d'avril 2026 (docs/SPEC.md).
const COURSE: ZonesParType = { fc: zonesFc(160, 180, 198), allure: zonesAllure(14, 17), puissance: [] };
const VELO: ZonesParType = { fc: zonesFc(152, 172, 190, true), allure: [], puissance: zonesPuissance(287) };

const min = (n: number) => n * 60;
const etape = (genre: Etape["genre"], secondes: number, cible: Etape["cible"]): Etape => ({
  genre,
  mesure: { type: "duree", secondes },
  cible,
});
const zoneAllure = (zone: 1 | 2 | 3 | 4 | 5) => ({ type: "allure" as const, mode: "zone" as const, zone });
const zoneFc = (zone: 1 | 2 | 3 | 4 | 5) => ({ type: "fc" as const, mode: "zone" as const, zone });

describe("zones : bornes et milieu", () => {
  it("zones ouvertes : largeur de la zone voisine", () => {
    expect(bornesZone(COURSE.allure, 1)).toEqual({ min: 11, max: 12.5 });
    expect(bornesZone(COURSE.allure, 5)).toEqual({ min: 17.5, max: 19 });
    expect(milieuZone(COURSE.allure, 4)).toBe(16.75);
    expect(milieuZone(COURSE.fc, 2)).toBe(150);
  });

  it("zoneDe : min(n) ≤ v < min(n + 1), sous Z1 → Z1, au-delà → Z5", () => {
    expect(zoneDe(COURSE.fc, 160)).toBe(2);
    expect(zoneDe(COURSE.fc, 161)).toBe(3);
    expect(zoneDe(COURSE.fc, 100)).toBe(1);
    expect(zoneDe(COURSE.fc, 210)).toBe(5);
    expect(zoneDe(COURSE.allure, 12.4)).toBe(1);
    expect(zoneDe([], 150)).toBeNull();
  });

  it("vitesse : allure directe, FC → zone d'allure de même numéro, vélo sans vitesse", () => {
    expect(vitesseCible(zoneAllure(2), COURSE)).toBe(13.25);
    expect(vitesseCible(zoneFc(4), COURSE)).toBe(16.75);
    expect(vitesseCible({ type: "allure", mode: "plage", min: 16.5, max: 17 }, COURSE)).toBe(16.75);
    expect(vitesseCible({ type: "puissance", mode: "zone", zone: 3 }, VELO)).toBeNull();
    expect(vitesseCible(null, COURSE)).toBeNull();
  });
});

describe("estimerSeance : séance structurée", () => {
  it("5 × [4 min Z4 + 2 min Z1] : 30 min, distance et zones multipliées par 5", () => {
    const s: Structure = {
      version: 1,
      elements: [
        {
          genre: "repetition",
          repetitions: 5,
          etapes: [etape("effort", min(4), zoneAllure(4)), etape("recuperation", min(2), zoneAllure(1))],
        },
      ],
    };
    const e = estimerSeance(s, COURSE);
    expect(e.dureeS).toBe(1800);
    // 4 min à 16,75 km/h = 1116,67 m; 2 min à 11,75 km/h = 391,67 m; × 5.
    expect(e.distanceM).toBeCloseTo(7541.7, 1);
    expect(e.tempsParZone).toEqual({ 1: 600, 2: 0, 3: 0, 4: 1200, 5: 0 });
    expect(e.dureeComplete && e.distanceComplete).toBe(true);
    expect(e.barres).toHaveLength(10);
    expect(e.barres[0]).toMatchObject({ zone: 4, intensite: 0.8, libelle: "4 min · Z4 allure" });
  });

  it("échauffement + blocs + retour au calme, étapes en durée et en distance", () => {
    const s: Structure = {
      version: 1,
      elements: [
        etape("echauffement", min(15), zoneFc(2)),
        {
          genre: "repetition",
          repetitions: 3,
          etapes: [
            { genre: "effort", mesure: { type: "distance", metres: 1000 }, cible: zoneAllure(5) },
            etape("recuperation", 90, zoneFc(1)),
          ],
        },
        { genre: "retour_au_calme", mesure: { type: "distance", metres: 2000 }, cible: zoneAllure(1) },
      ],
    };
    const e = estimerSeance(s, COURSE);
    // 15 min à 13,25 km/h = 3312,5 m; 1 km à 18,25 km/h = 197,26 s; 90 s à 11,75 km/h = 293,75 m;
    // 2 km à 11,75 km/h = 612,77 s.
    expect(e.dureeS).toBe(Math.round(900 + 3 * (3600 / 18.25) + 3 * 90 + (2 / 11.75) * 3600));
    expect(e.distanceM).toBeCloseTo(3312.5 + 3 * 1000 + 3 * 293.75 + 2000, 1);
    expect(e.tempsParZone[2]).toBe(900);
    expect(e.tempsParZone[5]).toBe(Math.round(3 * (3600 / 18.25)));
    expect(e.barres.map((b) => b.genre)).toEqual([
      "echauffement",
      "effort",
      "recuperation",
      "effort",
      "recuperation",
      "effort",
      "recuperation",
      "retour_au_calme",
    ]);
  });

  it("plage précise : zone du milieu de la plage, hauteur selon la position dans la zone", () => {
    const s: Structure = {
      version: 1,
      elements: [etape("effort", min(20), { type: "fc", mode: "plage", min: 170, max: 176 })],
    };
    const e = estimerSeance(s, COURSE);
    expect(e.tempsParZone[3]).toBe(1200); // milieu 173 bpm : Z3 (161–174)
    expect(e.barres[0]!.intensite).toBeGreaterThan(0.4);
    expect(e.barres[0]!.intensite).toBeLessThan(0.6);
  });

  it("vélo en durée : durée et zones connues, distance inconnue (jamais inventée)", () => {
    const s: Structure = {
      version: 1,
      elements: [
        etape("echauffement", min(10), null),
        { genre: "repetition", repetitions: 4, etapes: [etape("effort", min(8), { type: "puissance", mode: "zone", zone: 4 })] },
      ],
    };
    const e = estimerSeance(s, VELO);
    expect(e.dureeS).toBe(min(42));
    expect(e.dureeComplete).toBe(true);
    expect(e.distanceComplete).toBe(false);
    expect(e.distanceM).toBe(0);
    expect(e.tempsParZone[4]).toBe(min(32));
    expect(e.sansZone).toBe(min(10));
  });

  it("étape en distance sans vitesse : durée inconnue", () => {
    const s: Structure = {
      version: 1,
      elements: [{ genre: "effort", mesure: { type: "distance", metres: 20000 }, cible: null }],
    };
    const e = estimerSeance(s, VELO);
    expect(e.dureeComplete).toBe(false);
    expect(e.distanceM).toBe(20000);
  });

  it("sans zones (aucun seuil) : durée connue, cible sans zone, sans distance", () => {
    const s: Structure = { version: 1, elements: [etape("effort", min(30), { type: "fc", mode: "plage", min: 140, max: 150 })] };
    const e = estimerSeance(s, null);
    expect(e.dureeS).toBe(1800);
    expect(e.sansZone).toBe(1800);
    expect(e.distanceComplete).toBe(false);
  });
});

describe("estimerSeance : séance simple (sans étapes)", () => {
  it("« Sortie longue 2 h Z2 » en allure : distance déduite, 2 h en Z2", () => {
    const e = estimerSeance({ version: 1, elements: [], cible: zoneAllure(2) }, COURSE, { dureeS: 7200, distanceM: null });
    expect(e.dureeS).toBe(7200);
    expect(e.distanceM).toBe(26500);
    expect(e.tempsParZone[2]).toBe(7200);
  });

  it("distance saisie seule avec cible FC : durée déduite par la zone d'allure", () => {
    const e = estimerSeance({ version: 1, elements: [], cible: zoneFc(2) }, COURSE, { dureeS: null, distanceM: 13250 });
    expect(e.dureeS).toBe(3600);
  });

  it("valeurs saisies gardées telles quelles, même avec une cible", () => {
    const e = estimerSeance(null, COURSE, { dureeS: 3600, distanceM: 12000 });
    expect(e).toMatchObject({ dureeS: 3600, distanceM: 12000, sansZone: 3600 });
    expect(e.barres).toHaveLength(1);
  });

  it("rien de saisi : rien d'estimé", () => {
    const e = estimerSeance(null, COURSE);
    expect(e).toMatchObject({ dureeS: 0, distanceM: 0, dureeComplete: false, distanceComplete: false, barres: [] });
  });
});
