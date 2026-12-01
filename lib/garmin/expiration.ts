import { estDateValide, joursEntre } from "@/lib/dates";

/** L'avertissement apparaît 7 jours avant la date d'expiration de la clé. */
export const JOURS_AVERTISSEMENT = 7;

/** Clé du champ dans les métadonnées du compte Supabase Auth. */
export const CHAMP_EXPIRATION = "garmin_cle_expiration";

export type EtatExpiration =
  | { statut: "inconnue" }
  | { statut: "ok"; date: string; joursRestants: number }
  | { statut: "bientot"; date: string; joursRestants: number }
  | { statut: "expiree"; date: string; joursRestants: number };

/**
 * État de la clé Garmin à une date (AAAA-MM-JJ, Toronto). La clé reste valide
 * le jour de son expiration (0 jour restant) et est expirée le lendemain.
 */
export function etatExpiration(dateExpiration: string | null | undefined, aujourdhui: string): EtatExpiration {
  if (!dateExpiration || !estDateValide(dateExpiration)) return { statut: "inconnue" };
  const joursRestants = joursEntre(aujourdhui, dateExpiration);
  if (joursRestants < 0) return { statut: "expiree", date: dateExpiration, joursRestants };
  if (joursRestants <= JOURS_AVERTISSEMENT) return { statut: "bientot", date: dateExpiration, joursRestants };
  return { statut: "ok", date: dateExpiration, joursRestants };
}

/** Texte de l'avertissement, ou null s'il n'y a rien à signaler. */
export function messageExpiration(etat: EtatExpiration): string | null {
  switch (etat.statut) {
    case "inconnue":
    case "ok":
      return null;
    case "expiree":
      return `La clé Garmin a expiré le ${etat.date}. Crée une nouvelle clé dans Garmin Connect, mets-la dans GARMIN_API_KEY (Vercel), puis la nouvelle date ici.`;
    case "bientot":
      if (etat.joursRestants === 0) {
        return `La clé Garmin expire aujourd'hui (${etat.date}). Renouvelle-la dans Garmin Connect.`;
      }
      return `La clé Garmin expire dans ${etat.joursRestants} jour${etat.joursRestants > 1 ? "s" : ""} (${etat.date}). Renouvelle-la dans Garmin Connect.`;
  }
}

/** Lit la date dans les métadonnées du compte (valeur absente ou invalide → null). */
export function dateExpirationDesMetadonnees(metadonnees: Record<string, unknown> | null | undefined): string | null {
  const valeur = metadonnees?.[CHAMP_EXPIRATION];
  return typeof valeur === "string" && estDateValide(valeur) ? valeur : null;
}
