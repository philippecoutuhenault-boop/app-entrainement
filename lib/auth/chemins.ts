/**
 * Pages accessibles sans être connecté. /api/cron : tâches Vercel Cron, qui
 * n'ont pas de session et se protègent elles-mêmes avec CRON_SECRET.
 */
export const CHEMINS_PUBLICS = ["/login", "/auth/confirm", "/api/cron"] as const;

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
