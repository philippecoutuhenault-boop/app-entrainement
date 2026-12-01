/** Règles d'envoi d'un .FIT, partagées par la page Import (navigateur) et l'action serveur. */

/** Taille maximale d'un fichier envoyé (limite des requêtes Vercel : 4,5 Mo). */
export const TAILLE_MAX_FIT = 4 * 1024 * 1024;

/** Le nom se termine-t-il par .fit (sans tenir compte de la casse) ? */
export function estNomFit(nom: string): boolean {
  return /\.fit$/i.test(nom.trim());
}
