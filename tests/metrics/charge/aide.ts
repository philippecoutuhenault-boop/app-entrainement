/** Flux synthétiques à 1 Hz pour les tests de charge. */
export const constant = (dureeS: number, valeur: number | null) => ({
  temps: Array.from({ length: dureeS }, (_, i) => i),
  valeurs: Array.from({ length: dureeS }, () => valeur),
});

/** Tolérance ± 0,5 demandée : toBeCloseTo(x, 0) vérifie |écart| < 0,5. */
export const TOLERANCE = 0;
