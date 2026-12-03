import { describe, expect, it } from "vitest";
import {
  ecart,
  estStructuree,
  formaterEcartCharge,
  formaterEcartDenivele,
  formaterEcartDistance,
  formaterEcartDuree,
  lignesZonesComparees,
  pasProfil,
  profilRealise,
  serieMesure,
  tempsEnZonesSerie,
  typeDominant,
} from "@/lib/metrics/comparaison";
import { tempsParZoneParType } from "@/lib/metrics/seance-estimee";
import { zonesAllure, zonesFc, zonesPuissance } from "@/lib/metrics/zones";
import type { Structure } from "@/lib/seances/structure";
import type { ZonesParType } from "@/lib/seuils/types";

const COURSE: ZonesParType = { fc: zonesFc(160, 180, 198), allure: zonesAllure(14, 17), puissance: [] };
const VELO: ZonesParType = { fc: zonesFc(152, 172, 190, true), allure: [], puissance: zonesPuissance(287) };
const min = (n: number) => n * 60;

// 15 min Z2 FC + 5 × [4 min Z4 allure + 2 min sans cible] + 10 min Z1 FC.
const INTERVALLES: Structure = {
  version: 1,
  elements: [
    { genre: "echauffement", mesure: { type: "duree", secondes: min(15) }, cible: { type: "fc", mode: "zone", zone: 2 } },
    {
      genre: "repetition",
      repetitions: 5,
      etapes: [
        { genre: "effort", mesure: { type: "duree", secondes: min(4) }, cible: { type: "allure", mode: "zone", zone: 4 } },
        { genre: "recuperation", mesure: { type: "duree", secondes: min(2) }, cible: null },
      ],
    },
    { genre: "retour_au_calme", mesure: { type: "duree", secondes: min(10) }, cible: { type: "fc", mode: "zone", zone: 1 } },
  ],
  cible: null,
};

describe("écarts prévu / réalisé (nombres neutres)", () => {
  it("réalisé − prévu, inconnu si une valeur manque", () => {
    expect(ecart(3600, 3840)).toBe(240);
    expect(ecart(null, 3600)).toBeNull();
    expect(ecart(3600, null)).toBeNull();
  });

  it("textes signés", () => {
    expect(formaterEcartDuree(240)).toBe("+4 min");
    expect(formaterEcartDuree(-3900)).toBe("−1 h 05");
    expect(formaterEcartDuree(20)).toBe("±0 min");
    expect(formaterEcartDuree(null)).toBe("—");
    expect(formaterEcartDistance(820)).toBe("+0,8 km");
    expect(formaterEcartDistance(-1240)).toBe("−1,2 km");
    expect(formaterEcartDenivele(19.6)).toBe("+20 m");
    expect(formaterEcartCharge(-12.4)).toBe("−12");
    expect(formaterEcartCharge(0.2)).toBe("±0");
    expect(formaterEcartCharge(null)).toBe("—");
  });
});

describe("temps prévu par zone, par type de cible", () => {
  it("sépare FC et allure, compte les répétitions, met à part ce qui n'a pas de cible", () => {
    const p = tempsParZoneParType(INTERVALLES, COURSE);
    expect(p.parType.fc).toEqual({ 1: min(10), 2: min(15), 3: 0, 4: 0, 5: 0 });
    expect(p.parType.allure).toEqual({ 1: 0, 2: 0, 3: 0, 4: min(20), 5: 0 });
    expect(p.sansZone).toBe(min(10));
    // FC : 25 min; allure : 20 min.
    expect(typeDominant(p)).toBe("fc");
  });

  it("séance simple : durée saisie et cible", () => {
    const simple: Structure = { version: 1, elements: [], cible: { type: "puissance", mode: "zone", zone: 2 } };
    const p = tempsParZoneParType(simple, VELO, { dureeS: 7200, distanceM: null });
    expect(p.parType.puissance[2]).toBe(7200);
    expect(typeDominant(p)).toBe("puissance");
  });

  it("aucune cible : pas de type dominant", () => {
    const p = tempsParZoneParType({ version: 1, elements: [], cible: null }, COURSE, { dureeS: 3600, distanceM: null });
    expect(typeDominant(p)).toBeNull();
    expect(p.sansZone).toBe(3600);
  });
});

describe("temps réalisé par zone depuis les flux", () => {
  it("allure : vitesse m/s convertie en km/h, pauses retirées", () => {
    // 3 s à 4 m/s (14,4 km/h → Z3), pause de 60 s, 2 s à 4,75 m/s (17,1 km/h → Z4).
    const serie = serieMesure([0, 1, 2, 3, 63, 64, 65], [4, 4, 4, 4, 4.75, 4.75, 4.75], "allure");
    expect(serie).toHaveLength(7);
    const z = tempsEnZonesSerie(serie, COURSE.allure)!;
    expect(z[3]).toBe(4);
    expect(z[4]).toBe(3);
  });

  it("FC : secondes sans FC ignorées; sans zones → null", () => {
    const serie = serieMesure([0, 1, 2, 3], [150, null, 170, 0], "fc");
    expect(serie).toEqual([150, 170]);
    expect(tempsEnZonesSerie(serie, COURSE.fc)).toEqual({ 1: 0, 2: 1, 3: 1, 4: 0, 5: 0 });
    expect(tempsEnZonesSerie(serie, [])).toBeNull();
  });

  it("puissance absente = 0 W (roue libre, Z1)", () => {
    const z = tempsEnZonesSerie(serieMesure([0, 1, 2], [250, null, 300], "puissance"), VELO.puissance)!;
    expect(z).toEqual({ 1: 1, 2: 0, 3: 1, 4: 1, 5: 0 });
  });

  it("lignes Z1 → Z5 côte à côte", () => {
    const lignes = lignesZonesComparees({ 1: 60, 2: 0, 3: 0, 4: 0, 5: 0 }, null);
    expect(lignes).toHaveLength(5);
    expect(lignes[0]).toEqual({ numero: 1, prevuS: 60, realiseS: null });
  });
});

describe("profil réalisé", () => {
  it("moyenne mobile 30 s, un point par pas, dernier point gardé", () => {
    const serie = Array.from({ length: 61 }, (_, i) => (i < 30 ? 100 : 200));
    const p = profilRealise(serie, 10);
    expect(p.map((x) => x.t)).toEqual([0, 10, 20, 30, 40, 50, 60]);
    expect(p[0]!.v).toBe(100);
    expect(p[6]!.v).toBe(200);
    expect(p[3]!.v).toBeCloseTo((29 * 100 + 200) / 30, 1);
  });

  it("pas d'échantillonnage et séance structurée", () => {
    expect(pasProfil(1800)).toBe(5);
    expect(pasProfil(4 * 3600)).toBe(24);
    expect(estStructuree(INTERVALLES)).toBe(true);
    expect(estStructuree({ version: 1, elements: [], cible: null })).toBe(false);
    expect(estStructuree(null)).toBe(false);
  });
});
