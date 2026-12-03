/** Textes du tableau de bord (français du Québec). Pur. */
import type { Ecart } from "@/lib/tableau-de-bord/forme";

const nf0 = new Intl.NumberFormat("fr-CA", { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat("fr-CA", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const nf2 = new Intl.NumberFormat("fr-CA", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Valeur entière avec le vrai signe moins (ex. « −12 »). */
export function entier(x: number): string {
  const v = Math.round(x);
  return v < 0 ? `−${nf0.format(-v)}` : nf0.format(v === 0 ? 0 : v);
}

/** Écart signé à 1 décimale : « +3,3 », « −5,0 », « 0,0 ». */
export function ecartSigne(e: Pick<Ecart, "valeur">): string {
  if (e.valeur === 0) return nf1.format(0);
  return `${e.valeur > 0 ? "+" : "−"}${nf1.format(Math.abs(e.valeur))}`;
}

/** Ratio à 2 décimales (ACWR, monotonie), « — » si non calculable. */
export function ratio(x: number | null): string {
  return x === null ? "—" : nf2.format(x);
}

/** Charge totale : « 312 », « ≥ 312 » s'il manque des charges. */
export function chargeTotale(charge: number, incompletes: number): string {
  return `${incompletes > 0 ? "≥ " : ""}${nf0.format(Math.round(charge))}`;
}

/** Durée en heures et minutes : « 5 h 20 ». */
export function heuresMinutes(heures: number): string {
  const min = Math.round(heures * 60);
  return `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, "0")}`;
}

/** Minutes : « 45 min », « 1 h 20 » à partir de 60 min. */
export function minutes(min: number): string {
  return min < 60 ? `${min} min` : heuresMinutes(min / 60);
}
