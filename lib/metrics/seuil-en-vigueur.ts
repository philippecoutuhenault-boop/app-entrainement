/**
 * Choix du seuil en vigueur à une date. Pur, sans accès à la base.
 * Un seuil s'applique à partir de sa date d'effet (incluse), jusqu'à la veille
 * de la date d'effet du seuil suivant du même sport.
 */

/** Seuil dont la date d'effet est la plus récente sans dépasser la date (AAAA-MM-JJ), ou null. */
export function seuilEnVigueur<T extends { dateEffet: string }>(
  seuils: readonly T[],
  date: string,
): T | null {
  let choisi: T | null = null;
  for (const s of seuils) {
    // Le format AAAA-MM-JJ se compare correctement comme du texte.
    if (s.dateEffet <= date && (choisi === null || s.dateEffet > choisi.dateEffet)) {
      choisi = s;
    }
  }
  return choisi;
}

/** Seuils du plus récent au plus ancien (date d'effet décroissante). */
export function trierDuPlusRecent<T extends { dateEffet: string }>(seuils: readonly T[]): T[] {
  return [...seuils].sort((a, b) => (a.dateEffet < b.dateEffet ? 1 : a.dateEffet > b.dateEffet ? -1 : 0));
}
