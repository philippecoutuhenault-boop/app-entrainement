/**
 * Préférences d'affichage du calendrier, rangées dans les métadonnées du compte
 * Supabase Auth (comme les couleurs des sports), sans table. Pur.
 */

/** « Afficher le taux de réalisation » dans les totaux de la semaine (désactivé par défaut). */
export const CHAMP_TAUX_REALISATION = "afficher_taux_realisation";

/** Vrai seulement si l'option a été activée (toute autre valeur = désactivée). */
export function afficherTauxDesMetadonnees(metadonnees: unknown): boolean {
  return (metadonnees as Record<string, unknown> | null | undefined)?.[CHAMP_TAUX_REALISATION] === true;
}
