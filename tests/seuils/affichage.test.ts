import { describe, expect, it } from "vitest";
import { lignesSeuil } from "@/lib/seuils/affichage";

const VIDE = {
  fcMax: null,
  lt1Fc: null,
  lt2Fc: null,
  lt1Kmh: null,
  lt2Kmh: null,
  ftpW: null,
  cssS100m: null,
};

describe("lignesSeuil", () => {
  it("course : FC et vitesse en km/h et min/km", () => {
    expect(
      lignesSeuil("course", { ...VIDE, fcMax: 198, lt1Fc: 160, lt2Fc: 180, lt1Kmh: 14, lt2Kmh: 17 }),
    ).toEqual([
      { libelle: "FC max", valeur: "198 bpm" },
      { libelle: "LT1", valeur: "160 bpm · 14,0 km/h (4:17/km)" },
      { libelle: "LT2", valeur: "180 bpm · 17,0 km/h (3:32/km)" },
    ]);
  });

  it("vélo : FTP d'abord, sans vitesse", () => {
    expect(
      lignesSeuil("velo", { ...VIDE, ftpW: 287, fcMax: 198, lt1Fc: 152, lt2Fc: 172, lt1Kmh: 14 }),
    ).toEqual([
      { libelle: "FTP", valeur: "287 W" },
      { libelle: "FC max", valeur: "198 bpm" },
      { libelle: "LT1", valeur: "152 bpm" },
      { libelle: "LT2", valeur: "172 bpm" },
    ]);
  });

  it("natation : CSS ou « à tester »", () => {
    expect(lignesSeuil("natation", VIDE)).toEqual([{ libelle: "CSS", valeur: "à tester" }]);
    expect(lignesSeuil("natation", { ...VIDE, cssS100m: 95 })).toEqual([
      { libelle: "CSS", valeur: "1:35 /100 m" },
    ]);
  });
});
