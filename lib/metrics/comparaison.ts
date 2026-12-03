/**
 * Comparaison prévu / réalisé d'une séance liée (étape 2b). Pur, sans accès à
 * la base. Les écarts sont des nombres signés, affichés sans couleur : l'app
 * mesure, Philippe décide.
 */
import { serie1Hz } from "@/lib/metrics/charge/serie";
import { zoneDe } from "@/lib/metrics/seance-estimee";
import type { TempsPrevuParType } from "@/lib/metrics/seance-estimee";
import { NUMEROS_ZONE, TYPES_ZONE, type NumeroZone, type TypeZone, type Zone } from "@/lib/metrics/zones";
import type { Structure } from "@/lib/seances/structure";

/* ---------- Écarts ---------- */

/** Réalisé − prévu; null si l'une des deux valeurs est inconnue. */
export function ecart(prevu: number | null, realise: number | null): number | null {
  return prevu === null || realise === null ? null : realise - prevu;
}

const signe = (x: number) => (x > 0 ? "+" : x < 0 ? "−" : "±");
const km = new Intl.NumberFormat("fr-CA", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const entier = new Intl.NumberFormat("fr-CA", { maximumFractionDigits: 0 });

/** « +4 min », « −1 h 05 », « ±0 min »; « — » si inconnu. */
export function formaterEcartDuree(secondes: number | null): string {
  if (secondes === null) return "—";
  const min = Math.round(Math.abs(secondes) / 60);
  const texte = min >= 60 ? `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, "0")}` : `${min} min`;
  return `${min === 0 ? "±" : signe(secondes)}${texte}`;
}

/** « +0,8 km », « −1,2 km »; « — » si inconnu. */
export function formaterEcartDistance(metres: number | null): string {
  if (metres === null) return "—";
  const k = Math.round(Math.abs(metres) / 100) / 10;
  return `${k === 0 ? "±" : signe(metres)}${km.format(k)} km`;
}

/** « +20 m »; « — » si inconnu. */
export function formaterEcartDenivele(metres: number | null): string {
  if (metres === null) return "—";
  const m = Math.round(Math.abs(metres));
  return `${m === 0 ? "±" : signe(metres)}${m} m`;
}

/** « +5 », « −12 » (unité TSS); « — » si inconnu. */
export function formaterEcartCharge(charge: number | null): string {
  if (charge === null) return "—";
  const c = Math.round(Math.abs(charge));
  return `${c === 0 ? "±" : signe(charge)}${entier.format(c)}`;
}

/* ---------- Temps par zone ---------- */

/** Type de zone des cibles qui couvrent le plus de temps prévu; null si aucune cible. */
export function typeDominant(prevu: TempsPrevuParType): TypeZone | null {
  let meilleur: TypeZone | null = null;
  let max = 0;
  for (const t of TYPES_ZONE) {
    const total = NUMEROS_ZONE.reduce((s, n) => s + prevu.parType[t][n], 0);
    if (total > max) {
      max = total;
      meilleur = t;
    }
  }
  return meilleur;
}

/** Valeurs à 1 Hz d'une mesure, dans l'unité des zones (vitesse m/s → km/h). Pauses exclues. */
export function serieMesure(
  temps: readonly number[],
  valeurs: readonly (number | null)[],
  type: TypeZone,
): number[] {
  if (type === "allure") {
    return serie1Hz(
      temps,
      valeurs.map((v) => (v === null ? null : v * 3.6)),
      null,
    );
  }
  // Puissance absente = roue libre (0 W), comme pour la charge; FC absente ignorée.
  return serie1Hz(temps, valeurs, type === "puissance" ? 0 : null).filter((v) => type !== "fc" || v > 0);
}

/** Secondes passées dans chaque zone d'une série à 1 Hz; null sans zones. */
export function tempsEnZonesSerie(serie: readonly number[], zones: readonly Zone[]): Record<NumeroZone, number> | null {
  if (zones.length === 0) return null;
  const r: Record<NumeroZone, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const v of serie) r[zoneDe(zones, v)!] += 1;
  return r;
}

export interface LigneZoneComparee {
  numero: NumeroZone;
  prevuS: number | null;
  realiseS: number | null;
}

/** Lignes Z1 → Z5, prévu et réalisé côte à côte. */
export function lignesZonesComparees(
  prevu: Record<NumeroZone, number> | null,
  realise: Record<NumeroZone, number> | null,
): LigneZoneComparee[] {
  return NUMEROS_ZONE.map((n) => ({ numero: n, prevuS: prevu?.[n] ?? null, realiseS: realise?.[n] ?? null }));
}

/* ---------- Profil réalisé ---------- */

/** Séance structurée : au moins une étape (une séance simple n'a pas de graphique en barres). */
export const estStructuree = (s: Structure | null): s is Structure => (s?.elements.length ?? 0) > 0;

export interface PointProfil {
  /** s de temps en mouvement depuis le début */
  t: number;
  v: number;
}

/**
 * Profil réalisé pour le graphique : moyenne mobile de 30 s sur la série à
 * 1 Hz (temps en mouvement, pauses retirées), un point toutes les `pas` s.
 */
export function profilRealise(serie: readonly number[], pas = 10, fenetre = 30): PointProfil[] {
  const points: PointProfil[] = [];
  let somme = 0;
  for (let i = 0; i < serie.length; i++) {
    somme += serie[i]!;
    if (i >= fenetre) somme -= serie[i - fenetre]!;
    if (i % pas === 0 || i === serie.length - 1) {
      const n = Math.min(i + 1, fenetre);
      points.push({ t: i, v: Math.round((somme / n) * 10) / 10 });
    }
  }
  return points;
}

/** Pas d'échantillonnage pour garder environ 600 points au plus. */
export const pasProfil = (dureeS: number): number => Math.max(5, Math.ceil(dureeS / 600));
