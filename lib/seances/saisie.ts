/**
 * Lecture et affichage des valeurs saisies dans l'éditeur de séance (fr-CA).
 * Pur, sans accès à la base.
 */
import { formaterAllureDepuisKmh, lireAllure, minKmVersKmh } from "@/lib/metrics/allure";

const nombre = (t: string): number | null => {
  const n = Number(t.trim().replace(",", "."));
  return t.trim() !== "" && Number.isFinite(n) ? n : null;
};

/**
 * Durée en secondes. Formes acceptées : « 4 » ou « 90 min » (minutes), « 45 s »,
 * « 4:30 » (min:s), « 1:05:00 » (h:min:s), « 2 h », « 1 h 30 », « 1h30 ».
 * null si invalide ou nulle.
 */
export function lireDuree(texte: string): number | null {
  const t = texte.trim().toLowerCase().replace(",", ".");
  if (!t) return null;
  let s: number | null = null;
  const h = /^(\d+(?:\.\d+)?)\s*h\s*(?:(\d{1,2})\s*(?:min)?)?$/.exec(t);
  const deux = /^(\d+):([0-5]\d)$/.exec(t);
  const trois = /^(\d+):([0-5]\d):([0-5]\d)$/.exec(t);
  const min = /^(\d+(?:\.\d+)?)\s*(?:min|m)?$/.exec(t);
  const sec = /^(\d+)\s*s$/.exec(t);
  if (h) s = Number(h[1]) * 3600 + Number(h[2] ?? 0) * 60;
  else if (trois) s = Number(trois[1]) * 3600 + Number(trois[2]) * 60 + Number(trois[3]);
  else if (deux) s = Number(deux[1]) * 60 + Number(deux[2]);
  else if (sec) s = Number(sec[1]);
  else if (min) s = Number(min[1]) * 60;
  return s !== null && s > 0 && s <= 24 * 3600 ? Math.round(s) : null;
}

/** Durée pour un champ : « 4:30 » sous l'heure, « 1:05:00 » au-delà. */
export function formaterDureeSaisie(secondes: number): string {
  const s = Math.round(secondes);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = String(s % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${r}` : `${m}:${r}`;
}

/** Durée lisible : « 45 min », « 1 h 05 », « 4 min 30 s ». */
export function formaterDureeCourte(secondes: number): string {
  const s = Math.round(secondes);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h > 0) return `${h} h ${String(m).padStart(2, "0")}`;
  if (r > 0) return m > 0 ? `${m} min ${r} s` : `${r} s`;
  return `${m} min`;
}

/** Distance en mètres : « 10 » ou « 0,4 » (km), « 400 m », « 1,5 km ». null si invalide. */
export function lireDistance(texte: string): number | null {
  const t = texte.trim().toLowerCase();
  const m = /^([\d.,]+)\s*(km|m)?$/.exec(t);
  if (!m) return null;
  const n = nombre(m[1]!);
  if (n === null || n <= 0) return null;
  const metres = m[2] === "m" ? n : n * 1000;
  return metres <= 500_000 ? Math.round(metres * 10) / 10 : null;
}

const km = new Intl.NumberFormat("fr-CA", { maximumFractionDigits: 2 });

/** Distance pour un champ : « 400 m » sous le km, sinon « 1,5 » (km). */
export function formaterDistanceSaisie(metres: number): string {
  return metres < 1000 ? `${Math.round(metres)} m` : km.format(metres / 1000);
}

/** Nombre entier positif (bpm, W, m de D+). null si invalide. */
export function lireEntier(texte: string): number | null {
  const n = nombre(texte);
  return n !== null && n >= 0 && Number.isFinite(n) ? Math.round(n) : null;
}

/** Allure « m:ss » (min/km) → km/h, ou null. */
export function lireAllureKmh(texte: string): number | null {
  const a = lireAllure(texte);
  return a === null ? null : Math.round(minKmVersKmh(a) * 100) / 100;
}

/** km/h → « m:ss » (min/km). */
export function formaterAllureSaisie(kmh: number): string {
  return formaterAllureDepuisKmh(kmh);
}
