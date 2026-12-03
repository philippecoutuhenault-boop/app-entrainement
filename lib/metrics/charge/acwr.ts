/**
 * ACWR, monotonie et contrainte. Pur, sans accès à la base.
 * - ACWR = charge moyenne des 7 derniers jours / charge moyenne des 28 derniers jours.
 *   Zone prévue 0,8 à 1,3; alerte au-dessus de 1,5.
 * - Monotonie (Foster) = moyenne quotidienne sur 7 jours / écart-type de
 *   population sur 7 jours. Écart-type nul → « non calculable » (null). Alerte au-dessus de 2,0.
 * - Contrainte = charge de la semaine (7 jours) × monotonie.
 * Les fenêtres finissent au jour i inclus; sans assez de jours, la valeur est null.
 */

export const SEUIL_ALERTE_ACWR = 1.5;
export const SEUIL_ALERTE_MONOTONIE = 2.0;

const moyenne = (v: readonly number[]) => v.reduce((a, b) => a + b, 0) / v.length;

function fenetre(charges: readonly number[], i: number, n: number): number[] | null {
  if (i < n - 1 || i >= charges.length) return null;
  return charges.slice(i - n + 1, i + 1);
}

/** ACWR au jour i (au moins 28 jours de données); null si la moyenne 28 j est nulle. */
export function acwr(charges: readonly number[], i: number = charges.length - 1): number | null {
  const aigu = fenetre(charges, i, 7);
  const chronique = fenetre(charges, i, 28);
  if (!aigu || !chronique) return null;
  const m28 = moyenne(chronique);
  return m28 > 0 ? moyenne(aigu) / m28 : null;
}

export const alerteAcwr = (valeur: number | null) => valeur !== null && valeur > SEUIL_ALERTE_ACWR;

/** Monotonie d'une semaine (7 charges); null si l'écart-type est nul. */
export function monotonie(semaine: readonly number[]): number | null {
  if (semaine.length !== 7) return null;
  const m = moyenne(semaine);
  const ecartType = Math.sqrt(moyenne(semaine.map((c) => (c - m) ** 2)));
  return ecartType > 1e-9 ? m / ecartType : null;
}

/** Monotonie sur les 7 jours qui finissent au jour i. */
export function monotonieAu(charges: readonly number[], i: number = charges.length - 1): number | null {
  const s = fenetre(charges, i, 7);
  return s ? monotonie(s) : null;
}

export const alerteMonotonie = (valeur: number | null) => valeur !== null && valeur > SEUIL_ALERTE_MONOTONIE;

/** Contrainte d'une semaine (7 charges); null si la monotonie n'est pas calculable. */
export function contrainte(semaine: readonly number[]): number | null {
  const m = monotonie(semaine);
  return m === null ? null : semaine.reduce((a, b) => a + b, 0) * m;
}

export function contrainteAu(charges: readonly number[], i: number = charges.length - 1): number | null {
  const s = fenetre(charges, i, 7);
  return s ? contrainte(s) : null;
}
