/**
 * Charge par l'allure (course sur route, piste, tapis). Pur, sans accès à la base.
 * IF = vitesse normalisée / vitesse à LT2; rTSS = durée_h × IF² × 100.
 * Vitesse normalisée : même calcul que la NP (moyenne mobile 30 s, puissance 4,
 * moyenne, racine 4e), sur la vitesse.
 */
import { moyenneNormalisee, serie1Hz } from "@/lib/metrics/charge/serie";

/** Vitesse normalisée (km/h) d'un flux en m/s; null si moins de 30 s de vitesse. */
export function vitesseNormaliseeKmh(temps: readonly number[], vitesseMs: readonly (number | null)[]): number | null {
  const ms = moyenneNormalisee(serie1Hz(temps, vitesseMs, null));
  return ms === null ? null : ms * 3.6;
}

export function rTss(dureeS: number, vitesseKmh: number, lt2Kmh: number): number {
  if (dureeS <= 0 || vitesseKmh <= 0 || lt2Kmh <= 0) return 0;
  return (dureeS / 3600) * (vitesseKmh / lt2Kmh) ** 2 * 100;
}
