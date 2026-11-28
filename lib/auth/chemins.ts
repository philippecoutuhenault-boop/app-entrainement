/** Pages accessibles sans être connecté. */
export const CHEMINS_PUBLICS = ["/login", "/auth/confirm"] as const;

export function estCheminPublic(chemin: string): boolean {
  return CHEMINS_PUBLICS.some((p) => chemin === p || chemin.startsWith(`${p}/`));
}

/**
 * Chemin de retour après connexion, limité au site lui-même (pas de redirection
 * ouverte vers un autre domaine). Toute valeur douteuse donne « / ».
 */
export function cheminRetourSur(valeur: string | null | undefined): string {
  if (!valeur || !valeur.startsWith("/")) return "/";
  if (valeur.startsWith("//") || valeur.includes("\\")) return "/";
  // Caractères de contrôle (tabulation, retour de ligne...) : refusés.
  if (/[\u0000-\u001f\u007f]/.test(valeur)) return "/";
  if (estCheminPublic(valeur.split(/[?#]/)[0] ?? "")) return "/";
  return valeur;
}
