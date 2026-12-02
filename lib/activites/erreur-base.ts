/**
 * Erreurs de la base (Supabase / PostgreSQL) traduites en une cause lisible
 * pour les messages d'import. Pur, sans accès à la base.
 */

/** Erreur renvoyée par Supabase : code PostgreSQL (ou PostgREST) et message. */
export class ErreurBase extends Error {
  constructor(
    readonly code: string | undefined,
    message: string,
    readonly details?: string | null,
  ) {
    super(message);
    this.name = "ErreurBase";
  }
}

const MAX_CAUSE = 140;

const couper = (texte: string) => (texte.length > MAX_CAUSE ? `${texte.slice(0, MAX_CAUSE - 1)}…` : texte);

/** Cause lisible d'une erreur levée pendant l'import, en français. */
export function expliquerErreur(e: unknown): string {
  if (e instanceof ErreurBase) {
    const contrainte = /constraint "([^"]+)"/.exec(e.message)?.[1];
    switch (e.code) {
      case "23514":
        return couper(`valeur hors des limites acceptées par la base (contrainte ${contrainte ?? "inconnue"})`);
      case "23502":
        return couper(`valeur obligatoire manquante (${e.message})`);
      case "22P02":
        return couper(`valeur invalide pour la base (${e.message})`);
      case "22003":
        return couper(`nombre trop grand pour la base (${e.message})`);
      case "42501":
        return "accès refusé par la base (droits ou sécurité des lignes)";
      case "42703":
      case "PGRST202":
      case "PGRST204":
        return couper(`base pas à jour : migration SQL à appliquer (${e.message})`);
      default:
        return couper(e.code ? `${e.message} (code ${e.code})` : e.message);
    }
  }
  if (e instanceof Error && e.message) return couper(e.message);
  return "erreur inconnue";
}
