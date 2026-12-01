/**
 * Lecture de tests/fixtures/garmin-reference.md et comparaison avec les valeurs
 * lues dans les fixtures .FIT (sert aux tests et au tableau d'écarts).
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { decoderFit } from "@/lib/fit/decodage";
import { resumeDepuisFit, type ResumeActivite } from "@/lib/fit/resume";

export const DOSSIER_FIXTURES = path.join(__dirname, "..", "fixtures");

export interface ReferenceGarmin {
  fichier: string;
  sport: string;
  /** Temps de déplacement Garmin Connect, s */
  tempsDeplacementS: number;
  tempsEcouleS: number;
  distanceM: number;
  deniveleM: number;
  fcMoy: number;
}

const enSecondes = (t: string): number => {
  const parties = t.trim().split(":").map(Number);
  return parties.reduce((acc, p) => acc * 60 + p, 0);
};
const enNombre = (t: string): number => Number(t.replace(/[^\d,.]/g, "").replace(",", "."));

export function lireReferences(): ReferenceGarmin[] {
  const md = readFileSync(path.join(DOSSIER_FIXTURES, "garmin-reference.md"), "utf8");
  return md
    .split("\n")
    .filter((l) => /^\|\s*[\w-]+\.fit\s*\|/.test(l))
    .map((l) => {
      const c = l.split("|").slice(1, -1).map((x) => x.trim());
      return {
        fichier: c[0]!,
        sport: c[1]!,
        tempsDeplacementS: enSecondes(c[2]!),
        tempsEcouleS: enSecondes(c[3]!),
        distanceM: enNombre(c[4]!) * 1000,
        deniveleM: enNombre(c[5]!),
        fcMoy: enNombre(c[6]!),
      };
    });
}

export function lireFixture(fichier: string): Uint8Array {
  return readFileSync(path.join(DOSSIER_FIXTURES, fichier));
}

export function resumeFixture(fichier: string): ResumeActivite {
  return resumeDepuisFit(decoderFit(lireFixture(fichier)));
}

export interface LigneComparaison {
  fichier: string;
  mesure: string;
  calcule: number;
  garmin: number;
  /** écart relatif, % */
  ecartPct: number;
}

const ecart = (calcule: number, garmin: number) =>
  garmin === 0 ? (calcule === 0 ? 0 : Infinity) : ((calcule - garmin) / garmin) * 100;

export function comparer(ref: ReferenceGarmin, r: ResumeActivite): LigneComparaison[] {
  const lignes: [string, number, number][] = [
    ["Durée (chrono) vs temps de déplacement, s", r.dureeS, ref.tempsDeplacementS],
    ["Temps écoulé, s", r.dureeEcouleeS, ref.tempsEcouleS],
    ["Distance, m", r.distanceM ?? 0, ref.distanceM],
    ["D+, m", r.deniveleM ?? 0, ref.deniveleM],
    ["FC moyenne, bpm", r.fcMoy ?? 0, ref.fcMoy],
  ];
  return lignes.map(([mesure, calcule, garmin]) => ({
    fichier: ref.fichier,
    mesure,
    calcule,
    garmin,
    ecartPct: ecart(calcule, garmin),
  }));
}
