/**
 * Conversions vitesse ↔ allure. Pures, sans accès à la base.
 * Vitesse en km/h; allure en minutes décimales par km (4,25 = 4:15/km).
 */

/** km/h → min/km. Ex. 12,5 km/h → 4,8 min/km (4:48). */
export function kmhVersMinKm(kmh: number): number {
  if (!Number.isFinite(kmh) || kmh <= 0) {
    throw new RangeError(`Vitesse invalide : ${kmh}`);
  }
  return 60 / kmh;
}

/** min/km → km/h. Ex. 4,8 min/km → 12,5 km/h. */
export function minKmVersKmh(minKm: number): number {
  if (!Number.isFinite(minKm) || minKm <= 0) {
    throw new RangeError(`Allure invalide : ${minKm}`);
  }
  return 60 / minKm;
}

/** Durée en secondes → « m:ss » (arrondi à la seconde). */
export function formaterMinSec(secondes: number): string {
  const total = Math.round(secondes);
  const minutes = Math.floor(total / 60);
  const reste = total % 60;
  return `${minutes}:${String(reste).padStart(2, "0")}`;
}

/** min/km décimal → « m:ss ». Ex. 4,2857 → « 4:17 ». */
export function formaterAllure(minKm: number): string {
  return formaterMinSec(minKm * 60);
}

/** km/h → « m:ss » par km. Ex. 17,5 → « 3:26 ». */
export function formaterAllureDepuisKmh(kmh: number): string {
  return formaterAllure(kmhVersMinKm(kmh));
}

/** « m:ss » → secondes, ou null si le texte n'est pas une durée valide. */
export function lireMinSec(texte: string): number | null {
  const m = /^\s*(\d{1,2}):([0-5]\d)\s*$/.exec(texte);
  if (!m) return null;
  const secondes = Number(m[1]) * 60 + Number(m[2]);
  return secondes > 0 ? secondes : null;
}

/** « m:ss » → min/km décimal, ou null. Ex. « 4:48 » → 4,8. */
export function lireAllure(texte: string): number | null {
  const s = lireMinSec(texte);
  return s === null ? null : s / 60;
}
