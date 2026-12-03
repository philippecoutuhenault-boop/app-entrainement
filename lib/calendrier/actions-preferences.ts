"use server";

import { revalidatePath } from "next/cache";
import { exigerUtilisateur } from "@/lib/auth/session";
import { CHAMP_TAUX_REALISATION } from "@/lib/calendrier/preferences";
import { creerClientServeur } from "@/lib/supabase/server";

export type EtatPreference =
  | { statut: "initial" }
  | { statut: "enregistre"; active: boolean }
  | { statut: "erreur"; message: string };

/** Enregistre « Afficher le taux de réalisation » (case « taux » cochée = activée) dans les métadonnées du compte. */
export async function enregistrerAfficherTaux(_etat: EtatPreference, formulaire: FormData): Promise<EtatPreference> {
  await exigerUtilisateur();
  const active = formulaire.get("taux") === "on";
  const supabase = await creerClientServeur();
  const { error } = await supabase.auth.updateUser({ data: { [CHAMP_TAUX_REALISATION]: active } });
  if (error) {
    console.error("Taux de réalisation : échec", error.code, error.message);
    return { statut: "erreur", message: "Enregistrement impossible pour le moment. Réessaie." };
  }
  revalidatePath("/", "layout");
  return { statut: "enregistre", active };
}
