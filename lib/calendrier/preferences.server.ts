import "server-only";

import { afficherTauxDesMetadonnees } from "@/lib/calendrier/preferences";
import { creerClientServeur } from "@/lib/supabase/server";

/** Option « Afficher le taux de réalisation » de l'utilisateur connecté (désactivée par défaut). */
export async function lireAfficherTaux(): Promise<boolean> {
  const supabase = await creerClientServeur();
  const { data } = await supabase.auth.getUser();
  return afficherTauxDesMetadonnees(data.user?.user_metadata);
}
