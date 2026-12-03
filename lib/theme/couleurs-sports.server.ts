import "server-only";

import { couleursDesMetadonnees, type CouleursSports } from "@/lib/theme/couleurs-sports";
import { creerClientServeur } from "@/lib/supabase/server";

/** Couleurs des sports choisies dans Paramètres (métadonnées du compte). */
export async function lireCouleursSports(): Promise<CouleursSports> {
  const supabase = await creerClientServeur();
  const { data } = await supabase.auth.getUser();
  return couleursDesMetadonnees(data.user?.user_metadata);
}
