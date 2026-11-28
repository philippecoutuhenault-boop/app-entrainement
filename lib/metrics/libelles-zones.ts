/**
 * Libellés d'affichage des zones (fr-CA). Purs, sans accès à la base.
 * Zones ouvertes : Z1 « < x », Z5 « > x », comme dans docs/SPEC.md.
 */
import { formaterAllureDepuisKmh } from "@/lib/metrics/allure";
import type { Zone } from "@/lib/metrics/zones";

const nombre = new Intl.NumberFormat("fr-CA", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 2,
});

/** 12.5 → « 12,5 »; 14 → « 14,0 ». */
export function formaterKmh(kmh: number): string {
  return nombre.format(kmh);
}

/** Tiret demi-cadratin entre deux bornes. */
const entre = (a: string, b: string) => `${a}–${b}`;

/** Bornes entières (bpm ou W). Z1 ouverte : « < max+1 »; Z5 ouverte : « > min−1 ». */
export function libelleEntier(z: Pick<Zone, "min" | "max">): string {
  if (z.min === null && z.max !== null) return `< ${z.max + 1}`;
  if (z.max === null && z.min !== null) return `> ${z.min - 1}`;
  if (z.min !== null && z.max !== null) return entre(String(z.min), String(z.max));
  return "—";
}

/** Vitesse en km/h : « < 12,5 », « 12,5–14,0 », « > 17,5 ». */
export function libelleKmh(z: Pick<Zone, "min" | "max">): string {
  if (z.min === null && z.max !== null) return `< ${formaterKmh(z.max)}`;
  if (z.max === null && z.min !== null) return `> ${formaterKmh(z.min)}`;
  if (z.min !== null && z.max !== null) return entre(formaterKmh(z.min), formaterKmh(z.max));
  return "—";
}

/** Allure en min/km, du plus lent au plus rapide : « 4:48–4:17 ». */
export function libelleMinKm(z: Pick<Zone, "min" | "max">): string {
  if (z.min === null && z.max !== null) return `plus lent que ${formaterAllureDepuisKmh(z.max)}`;
  if (z.max === null && z.min !== null) return `plus rapide que ${formaterAllureDepuisKmh(z.min)}`;
  if (z.min !== null && z.max !== null) {
    return entre(formaterAllureDepuisKmh(z.min), formaterAllureDepuisKmh(z.max));
  }
  return "—";
}

/**
 * Pourcentage de FTP d'une zone de puissance : début arrondi vers le haut,
 * fin arrondie au plus près (287 W → « 56–75 % », « 76–90 % », « > 105 % »).
 */
export function libellePourcentFtp(z: Pick<Zone, "min" | "max">, ftpW: number): string {
  const debut = (w: number) => Math.ceil((w / ftpW) * 100 - 1e-9);
  const fin = (w: number) => Math.round((w / ftpW) * 100);
  if (z.min === null && z.max !== null) return `< ${debut(z.max + 1)} %`;
  if (z.max === null && z.min !== null) return `> ${fin(z.min - 1)} %`;
  if (z.min !== null && z.max !== null) return `${entre(String(debut(z.min)), String(fin(z.max)))} %`;
  return "—";
}
