/** Met un courriel sous une forme comparable : sans espaces autour, en minuscules. */
export function normaliserCourriel(courriel: string): string {
  return courriel.trim().toLowerCase();
}

/**
 * Vrai seulement si `courriel` correspond au courriel autorisé (ALLOWED_EMAIL).
 * Refuse tout si l'un des deux est absent ou vide : sans configuration, personne n'entre.
 */
export function estCourrielAutorise(
  courriel: string | null | undefined,
  autorise: string | null | undefined,
): boolean {
  if (!courriel || !autorise) return false;
  const a = normaliserCourriel(autorise);
  return a !== "" && normaliserCourriel(courriel) === a;
}
