"use server";

import { revalidatePath } from "next/cache";
import { exigerUtilisateur } from "@/lib/auth/session";
import { CHAMP_COULEURS_SPORTS, couleursDuFormulaire } from "@/lib/theme/couleurs-sports";
import { creerClientServeur } from "@/lib/supabase/server";

export type EtatCouleurs =
  | { statut: "initial" }
  | { statut: "enregistre" }
  | { statut: "erreur"; message: string };

/**
 * Enregistre les couleurs des sports dans les métadonnées du compte Supabase
 * Auth (aucune table). « Par défaut » envoie reinitialiser=1 : tout est effacé.
 */
export async function enregistrerCouleursSports(_etat: EtatCouleurs, formulaire: FormData): Promise<EtatCouleurs> {
  await exigerUtilisateur();

  const reinitialiser = formulaire.get("reinitialiser") === "1";
  const choix = reinitialiser ? {} : couleursDuFormulaire((nom) => {
    const v = formulaire.get(nom);
    return typeof v === "string" ? v : null;
  });
  if (choix === null) return { statut: "erreur", message: "Couleur invalide (format #rrggbb)." };

  const supabase = await creerClientServeur();
  const { error } = await supabase.auth.updateUser({
    data: { [CHAMP_COULEURS_SPORTS]: Object.keys(choix).length ? choix : null },
  });
  if (error) {
    console.error("Couleurs des sports : échec", error.code, error.message);
    return { statut: "erreur", message: "Enregistrement impossible pour le moment. Réessaie." };
  }
  revalidatePath("/", "layout");
  return { statut: "enregistre" };
}
