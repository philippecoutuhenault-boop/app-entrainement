import { describe, expect, it } from "vitest";
import { decoderFit } from "@/lib/fit/decodage";
import {
  decoderColonne,
  encoderColonne,
  encoderFlux,
  fluxDepuisRecords,
  octetsDepuisBytea,
} from "@/lib/fit/flux";
import { resumeDepuisFit } from "@/lib/fit/resume";
import { lireFixture } from "./reference";

const debut = new Date("2026-11-28T12:00:00Z");
const a = (s: number) => new Date(debut.getTime() + s * 1000);

describe("fluxDepuisRecords", () => {
  it("aligne les colonnes sur le temps, null si la mesure manque", () => {
    const flux = fluxDepuisRecords(
      [
        { timestamp: a(0), heartRate: 120, enhancedSpeed: 3.21456, power: 250, enhancedAltitude: 100.04 },
        { timestamp: a(1), speed: 3.3, altitude: 101 },
        { heartRate: 130 }, // sans horodatage : ignoré
      ],
      debut,
    );
    expect(flux).toEqual({
      temps: [0, 1],
      fc: [120, null],
      vitesse: [3.215, 3.3],
      puissance: [250, null],
      altitude: [100, 101],
    });
  });
});

describe("encodage gzip-json", () => {
  it("aller-retour d'une colonne", () => {
    const valeurs = [1, null, 3.5, 0];
    expect(decoderColonne(encoderColonne(valeurs))).toEqual(valeurs);
  });

  it("colonne absente partout → null; base64 relu à l'identique", () => {
    const e = encoderFlux({ temps: [0, 1], fc: [null, null], vitesse: [1, 2], puissance: [null, null], altitude: [5, 6] });
    expect(e.nb_echantillons).toBe(2);
    expect(e.fc).toBeNull();
    expect(e.puissance).toBeNull();
    expect(decoderColonne(Buffer.from(e.vitesse!, "base64"))).toEqual([1, 2]);
  });

  it("bytea hexadécimal de l'API Supabase", () => {
    const octets = encoderColonne([7, 8]);
    expect(decoderColonne(octetsDepuisBytea("\\x" + octets.toString("hex")))).toEqual([7, 8]);
    expect(() => octetsDepuisBytea("abc")).toThrow();
  });

  it("fixture vélo : 5208 échantillons, compression efficace", () => {
    const m = decoderFit(lireFixture("velo-2026-11-28.fit"));
    const flux = fluxDepuisRecords(m.records, resumeDepuisFit(m).debut);
    expect(flux.temps).toHaveLength(5208);
    const e = encoderFlux(flux);
    const taille = [e.temps, e.fc, e.vitesse, e.puissance, e.altitude]
      .map((c) => Buffer.from(c!, "base64").length)
      .reduce((x, y) => x + y, 0);
    expect(taille).toBeLessThan(80_000);
    expect(decoderColonne(Buffer.from(e.fc!, "base64"))).toEqual(flux.fc);
  });
});
