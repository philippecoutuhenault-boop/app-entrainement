"use server";

import { revalidatePath } from "next/cache";
import { exigerUtilisateur } from "@/lib/auth/session";
import { estDateValide } from "@/lib/dates";
import { CHAMP_EXPIRATION } from "@/lib/garmin/expiration";
import { creerClientServeur } from "@/lib/supabase/server";

export type EtatExpirationCle =
  | { statut: "initial" }
  | { statut: "enregistre"; date: string | null }
  | { statut: "erreur"; message: string };

/**
 * Enregistre la date d'expiration de la clé Garmin dans les métadonnées du
 * compte Supabase Auth (aucune table). Champ vide → date effacée.
 */
export async function enregistrerExpirationCle(
  _etat: EtatExpirationCle,
  formulaire: FormData,
): Promise<EtatExpirationCle> {
  await exigerUtilisateur();

  const texte = String(formulaire.get("date") ?? "").trim();
  if (texte && !estDateValide(texte)) {
    return { statut: "erreur", message: "Date invalide (format AAAA-MM-JJ)." };
  }
  const date = texte || null;

  const supabase = await creerClientServeur();
  const { error } = await supabase.auth.updateUser({ data: { [CHAMP_EXPIRATION]: date } });
  if (error) {
    console.error("Date d'expiration Garmin : échec", error.code, error.message);
    return { statut: "erreur", message: "Enregistrement impossible pour le moment. Réessaie." };
  }

  revalidatePath("/", "layout");
  return { statut: "enregistre", date };
}
