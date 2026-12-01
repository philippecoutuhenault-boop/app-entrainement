import { describe, expect, it } from "vitest";
import {
  libelleEntier,
  libelleKmh,
  libelleMinKm,
  libellePourcentFtp,
} from "@/lib/metrics/libelles-zones";
import {
  ajusterBorne,
  calculerZones,
  fcVeloEstimee,
  validerZones,
  zonesAllure,
  zonesDuType,
  zonesFc,
  zonesPuissance,
  type ValeursSeuil,
  type Zone,
} from "@/lib/metrics/zones";

const bornes = (zones: Zone[]) => zones.map((z) => [z.min, z.max]);

// Test lactate d'avril 2026 (docs/SPEC.md).
const COURSE: ValeursSeuil = {
  fcMax: 198,
  lt1Fc: 160,
  lt2Fc: 180,
  lt1Kmh: 14,
  lt2Kmh: 17,
  ftpW: null,
  cssS100m: null,
};

describe("zones FC", () => {
  it("redonne le tableau du test lactate (LT1 160, LT2 180, FC max 198)", () => {
    expect(bornes(zonesFc(160, 180, 198))).toEqual([
      [120, 139],
      [140, 160],
      [161, 174],
      [175, 182],
      [183, 198],
    ]);
  });

  it("vélo : zones de course moins 8 bpm, FC max inchangée, marquées estimées", () => {
    const velo = fcVeloEstimee(COURSE);
    expect(velo).toEqual({ fcMax: 198, lt1Fc: 152, lt2Fc: 172 });
    const zones = zonesFc(velo.lt1Fc!, velo.lt2Fc!, velo.fcMax!, true);
    expect(bornes(zones)).toEqual([
      [112, 131],
      [132, 152],
      [153, 166],
      [167, 174],
      [175, 198],
    ]);
    expect(zones.every((z) => z.estimee)).toBe(true);
  });

  it("suit un nouveau test (LT1 164, LT2 183)", () => {
    expect(bornes(zonesFc(164, 183, 198))).toEqual([
      [124, 143],
      [144, 164],
      [165, 177],
      [178, 185],
      [186, 198],
    ]);
  });
});

describe("zones d'allure", () => {
  it("redonne le tableau de la SPEC (LT1 14 km/h, LT2 17 km/h)", () => {
    const zones = zonesAllure(14, 17);
    expect(bornes(zones)).toEqual([
      [null, 12.5],
      [12.5, 14],
      [14, 16],
      [16, 17.5],
      [17.5, null],
    ]);
    expect(zones.map(libelleKmh)).toEqual([
      "< 12,5",
      "12,5–14,0",
      "14,0–16,0",
      "16,0–17,5",
      "> 17,5",
    ]);
    expect(zones.map(libelleMinKm)).toEqual([
      "plus lent que 4:48",
      "4:48–4:17",
      "4:17–3:45",
      "3:45–3:26",
      "plus rapide que 3:26",
    ]);
  });

  it("garde 2 décimales avec des seuils non entiers", () => {
    expect(bornes(zonesAllure(14.3, 17.25))[1]).toEqual([12.8, 14.3]);
    expect(bornes(zonesAllure(14.3, 17.25))[3]).toEqual([16.25, 17.75]);
  });
});

describe("zones de puissance", () => {
  it("redonne le tableau de la SPEC (FTP 287 W)", () => {
    const zones = zonesPuissance(287);
    expect(bornes(zones)).toEqual([
      [null, 159],
      [160, 215],
      [216, 258],
      [259, 301],
      [302, null],
    ]);
    expect(zones.map(libelleEntier)).toEqual(["< 160", "160–215", "216–258", "259–301", "> 301"]);
    expect(zones.map((z) => libellePourcentFtp(z, 287))).toEqual([
      "< 56 %",
      "56–75 %",
      "76–90 %",
      "91–105 %",
      "> 105 %",
    ]);
  });

  it("FTP 300 W : bornes exactes", () => {
    expect(bornes(zonesPuissance(300))).toEqual([
      [null, 167],
      [168, 225],
      [226, 270],
      [271, 315],
      [316, null],
    ]);
  });
});

describe("calculerZones", () => {
  it("course : FC + allure", () => {
    const zones = calculerZones("course", COURSE);
    expect(zonesDuType(zones, "fc")).toHaveLength(5);
    expect(zonesDuType(zones, "allure")).toHaveLength(5);
    expect(zonesDuType(zones, "puissance")).toHaveLength(0);
    expect(validerZones(zones)).toEqual([]);
  });

  it("trail : FC seulement", () => {
    const zones = calculerZones("trail", COURSE);
    expect(zones.every((z) => z.type === "fc")).toBe(true);
    expect(zones).toHaveLength(5);
  });

  it("vélo : FC estimée + puissance", () => {
    const zones = calculerZones(
      "velo",
      { ...COURSE, ...fcVeloEstimee(COURSE), lt1Kmh: null, lt2Kmh: null, ftpW: 287 },
      { fcEstimee: true },
    );
    expect(zonesDuType(zones, "fc").every((z) => z.estimee)).toBe(true);
    expect(zonesDuType(zones, "puissance").every((z) => !z.estimee)).toBe(true);
    expect(zonesDuType(zones, "allure")).toHaveLength(0);
  });

  it("natation : aucune zone", () => {
    expect(calculerZones("natation", { ...COURSE, cssS100m: 95 })).toEqual([]);
  });

  it("omet un type si un seuil manque", () => {
    expect(calculerZones("course", { ...COURSE, lt2Kmh: null }).map((z) => z.type)).not.toContain(
      "allure",
    );
  });
});

describe("ajustement manuel des bornes", () => {
  it("FC : changer la fin de Z2 décale le début de Z3", () => {
    const zones = ajusterBorne(zonesFc(160, 180, 198), "fc", 2, "max", 158);
    expect(bornes(zones).slice(1, 3)).toEqual([
      [140, 158],
      [159, 174],
    ]);
    expect(validerZones(zones)).toEqual([]);
  });

  it("FC : changer le début de Z4 décale la fin de Z3", () => {
    const zones = ajusterBorne(zonesFc(160, 180, 198), "fc", 4, "min", 177);
    expect(bornes(zones).slice(2, 4)).toEqual([
      [161, 176],
      [177, 182],
    ]);
  });

  it("allure : la borne voisine prend la même valeur", () => {
    const zones = ajusterBorne(zonesAllure(14, 17), "allure", 3, "max", 15.8);
    expect(bornes(zones).slice(2, 4)).toEqual([
      [14, 15.8],
      [15.8, 17.5],
    ]);
    expect(validerZones(zones)).toEqual([]);
  });

  it("ne touche pas aux autres types", () => {
    const depart = [...zonesFc(160, 180, 198), ...zonesPuissance(287)];
    const zones = ajusterBorne(depart, "puissance", 2, "max", 210);
    expect(zonesDuType(zones, "fc")).toEqual(zonesDuType(depart, "fc"));
    expect(zonesDuType(zones, "puissance")[2]!.min).toBe(211);
  });
});

describe("validerZones", () => {
  it("signale un minimum plus grand que le maximum", () => {
    const zones = ajusterBorne(zonesFc(160, 180, 198), "fc", 3, "max", 150);
    expect(validerZones(zones).join(" ")).toMatch(/Z3 a un minimum plus grand/);
  });

  it("signale un trou entre deux zones", () => {
    const zones = zonesFc(160, 180, 198).map((z) => (z.numero === 3 ? { ...z, min: 163 } : z));
    expect(validerZones(zones).join(" ")).toMatch(/Z3 doit commencer juste après la fin de Z2/);
  });

  it("signale une zone manquante ou une borne FC vide", () => {
    expect(validerZones(zonesFc(160, 180, 198).slice(0, 4))).toHaveLength(1);
    const vide = zonesFc(160, 180, 198).map((z) => (z.numero === 5 ? { ...z, max: null } : z));
    expect(validerZones(vide).join(" ")).toMatch(/Z5 doit avoir ses deux bornes/);
  });
});
