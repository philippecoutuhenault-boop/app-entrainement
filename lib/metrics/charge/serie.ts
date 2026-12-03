/**
 * Mise à 1 Hz d'un flux (temps en s depuis le début, valeurs alignées), pour
 * les moyennes mobiles de 30 s. Pur, sans accès à la base.
 *
 * Chaque échantillon vaut jusqu'au suivant, en secondes entières. Un écart de
 * plus de TROU_MAX_S entre deux échantillons est une pause (chrono arrêté) :
 * il n'est pas rempli et les deux morceaux sont mis bout à bout.
 */

/** Écart au-delà duquel deux échantillons sont séparés par une pause (s). */
export const TROU_MAX_S = 10;

/**
 * Valeurs seconde par seconde. Une valeur absente (null) devient
 * `remplacement` (ex. 0 pour la puissance, sans pédaler); avec
 * remplacement = null, elle est ignorée.
 */
export function serie1Hz(
  temps: readonly number[],
  valeurs: readonly (number | null)[],
  remplacement: number | null,
): number[] {
  const sortie: number[] = [];
  for (let i = 0; i < temps.length; i++) {
    const t = temps[i]!;
    const suivant = i + 1 < temps.length ? temps[i + 1]! : t + 1;
    const ecart = suivant - t;
    const n = ecart <= 0 ? 0 : ecart > TROU_MAX_S ? 1 : Math.round(ecart);
    const brute = valeurs[i];
    const v = brute === null || brute === undefined || !Number.isFinite(brute) ? remplacement : brute;
    if (v === null) continue;
    for (let k = 0; k < n; k++) sortie.push(v);
  }
  return sortie;
}

/** Fenêtre de la moyenne mobile (s). */
export const FENETRE_S = 30;

/**
 * Moyenne normalisée : moyenne mobile 30 s, puissance 4, moyenne, racine 4e.
 * null si la série compte moins de 30 s.
 */
export function moyenneNormalisee(serie: readonly number[]): number | null {
  if (serie.length < FENETRE_S) return null;
  let somme = 0;
  for (let i = 0; i < FENETRE_S; i++) somme += serie[i]!;
  let total4 = (somme / FENETRE_S) ** 4;
  let n = 1;
  for (let i = FENETRE_S; i < serie.length; i++) {
    somme += serie[i]! - serie[i - FENETRE_S]!;
    total4 += (somme / FENETRE_S) ** 4;
    n += 1;
  }
  return (total4 / n) ** 0.25;
}
