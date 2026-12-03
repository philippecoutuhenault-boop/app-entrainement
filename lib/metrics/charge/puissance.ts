/**
 * Charge par la puissance (vélo). Pur, sans accès à la base.
 * NP = puissance normalisée (moyenne mobile 30 s, puissance 4, moyenne, racine 4e).
 * IF = NP / FTP; TSS = (durée_s × NP × IF) / (FTP × 3600) × 100.
 */
import { moyenneNormalisee, serie1Hz } from "@/lib/metrics/charge/serie";

/** NP (W) d'un flux; une puissance absente compte 0 W. null si moins de 30 s. */
export function puissanceNormalisee(temps: readonly number[], puissance: readonly (number | null)[]): number | null {
  return moyenneNormalisee(serie1Hz(temps, puissance, 0));
}

export function tssPuissance(dureeS: number, npW: number, ftpW: number): number {
  if (dureeS <= 0 || npW <= 0 || ftpW <= 0) return 0;
  const intensite = npW / ftpW;
  return ((dureeS * npW * intensite) / (ftpW * 3600)) * 100;
}
