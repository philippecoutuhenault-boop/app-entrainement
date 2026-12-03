/**
 * Session-RPE (musculation, natation sans montre, toute séance sans données
 * fiables). Pur, sans accès à la base.
 * charge = durée (min) × RPE × k, k = 0,2 par défaut (1 h à RPE ≈ 8,3 ≈ 100).
 */

export const K_SESSION_RPE = 0.2;

export function sessionRpe(dureeMin: number, rpe: number, k: number = K_SESSION_RPE): number {
  if (dureeMin <= 0 || rpe <= 0 || k <= 0) return 0;
  return dureeMin * rpe * k;
}

export const estRpeValide = (rpe: number | null | undefined): rpe is number =>
  typeof rpe === "number" && Number.isFinite(rpe) && rpe >= 1 && rpe <= 10;
