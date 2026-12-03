/**
 * Structure d'une séance (colonne structure des tables planned_workouts et
 * workout_templates), version 1. Pur, sans accès à la base.
 *
 * {
 *   "version": 1,
 *   "elements": [
 *     { "genre": "echauffement", "mesure": { "type": "duree", "secondes": 900 },
 *       "cible": { "type": "fc", "mode": "zone", "zone": 2 } },
 *     { "genre": "repetition", "repetitions": 5, "etapes": [
 *       { "genre": "effort", "mesure": { "type": "duree", "secondes": 240 },
 *         "cible": { "type": "allure", "mode": "plage", "min": 16.5, "max": 17 } },
 *       { "genre": "recuperation", "mesure": { "type": "duree", "secondes": 120 }, "cible": null } ] }
 *   ],
 *   "cible": null
 * }
 *
 * Unités des plages : FC en bpm, allure en km/h (saisie et affichée en min/km),
 * puissance en W. Une séance simple n'a aucun élément : sa durée et sa
 * distance prévues sont saisies, avec une cible facultative (« cible »).
 * Les blocs répétés ne s'imbriquent pas.
 */
import { NUMEROS_ZONE, TYPES_ZONE, type NumeroZone, type TypeZone } from "@/lib/metrics/zones";

export const GENRES_ETAPE = ["echauffement", "effort", "recuperation", "retour_au_calme"] as const;
export type GenreEtape = (typeof GENRES_ETAPE)[number];

export const LIBELLES_GENRE: Record<GenreEtape, string> = {
  echauffement: "Échauffement",
  effort: "Effort",
  recuperation: "Récupération",
  retour_au_calme: "Retour au calme",
};

export type Mesure = { type: "duree"; secondes: number } | { type: "distance"; metres: number };

export type Cible =
  | { type: TypeZone; mode: "zone"; zone: NumeroZone }
  | { type: TypeZone; mode: "plage"; min: number; max: number };

export interface Etape {
  genre: GenreEtape;
  mesure: Mesure;
  cible: Cible | null;
  note?: string;
}

export interface Bloc {
  genre: "repetition";
  repetitions: number;
  etapes: Etape[];
}

export type Element = Etape | Bloc;

export interface Structure {
  version: 1;
  elements: Element[];
  /** Cible d'une séance simple (sans éléments). */
  cible?: Cible | null;
}

export const LIMITES = {
  elements: 100,
  etapesParBloc: 20,
  repetitions: 50,
  secondes: 24 * 3600,
  metres: 500_000,
  note: 500,
} as const;

export const estBloc = (e: Element): e is Bloc => e.genre === "repetition";

export const structureVide = (): Structure => ({ version: 1, elements: [], cible: null });

const objet = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const nombrePositif = (v: unknown, max: number): v is number =>
  typeof v === "number" && Number.isFinite(v) && v > 0 && v <= max;

function lireMesure(v: unknown): Mesure | null {
  if (!objet(v)) return null;
  if (v.type === "duree" && nombrePositif(v.secondes, LIMITES.secondes)) {
    return { type: "duree", secondes: Math.round(v.secondes) };
  }
  if (v.type === "distance" && nombrePositif(v.metres, LIMITES.metres)) {
    return { type: "distance", metres: v.metres };
  }
  return null;
}

/** Cible valide, null si absente; undefined si invalide. */
export function lireCible(v: unknown): Cible | null | undefined {
  if (v === null || v === undefined) return null;
  if (!objet(v) || !(TYPES_ZONE as readonly unknown[]).includes(v.type)) return undefined;
  const type = v.type as TypeZone;
  if (v.mode === "zone") {
    return (NUMEROS_ZONE as readonly unknown[]).includes(v.zone)
      ? { type, mode: "zone", zone: v.zone as NumeroZone }
      : undefined;
  }
  if (v.mode === "plage" && nombrePositif(v.min, 10_000) && nombrePositif(v.max, 10_000) && v.min <= v.max) {
    return { type, mode: "plage", min: v.min, max: v.max };
  }
  return undefined;
}

function lireEtape(v: unknown): Etape | null {
  if (!objet(v) || !(GENRES_ETAPE as readonly unknown[]).includes(v.genre)) return null;
  const mesure = lireMesure(v.mesure);
  const cible = lireCible(v.cible);
  if (!mesure || cible === undefined) return null;
  const etape: Etape = { genre: v.genre as GenreEtape, mesure, cible };
  if (typeof v.note === "string" && v.note.trim()) etape.note = v.note.trim().slice(0, LIMITES.note);
  return etape;
}

function lireElement(v: unknown): Element | null {
  if (objet(v) && v.genre === "repetition") {
    const r = v.repetitions;
    if (!Number.isInteger(r) || (r as number) < 1 || (r as number) > LIMITES.repetitions) return null;
    if (!Array.isArray(v.etapes) || v.etapes.length === 0 || v.etapes.length > LIMITES.etapesParBloc) return null;
    const etapes = v.etapes.map(lireEtape);
    if (etapes.some((e) => e === null)) return null;
    return { genre: "repetition", repetitions: r as number, etapes: etapes as Etape[] };
  }
  return lireEtape(v);
}

/** Structure validée, ou null si le JSON n'est pas une structure valide. */
export function lireStructure(v: unknown): Structure | null {
  if (!objet(v) || v.version !== 1 || !Array.isArray(v.elements)) return null;
  if (v.elements.length > LIMITES.elements) return null;
  const elements = v.elements.map(lireElement);
  if (elements.some((e) => e === null)) return null;
  const cible = lireCible(v.cible);
  if (cible === undefined) return null;
  return { version: 1, elements: elements as Element[], cible };
}
