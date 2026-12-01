import "server-only";

import { aujourdhui } from "@/lib/dates";
import { dateExpirationDesMetadonnees, etatExpiration, type EtatExpiration } from "@/lib/garmin/expiration";
import { creerClientServeur } from "@/lib/supabase/server";

/** Date d'expiration de la clé Garmin saisie dans Paramètres (métadonnées du compte). */
export async function lireExpirationCle(): Promise<{ date: string | null; etat: EtatExpiration }> {
  const supabase = await creerClientServeur();
  const { data } = await supabase.auth.getUser();
  const date = dateExpirationDesMetadonnees(data.user?.user_metadata);
  return { date, etat: etatExpiration(date, aujourdhui()) };
}
