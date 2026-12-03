"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { exigerUtilisateur } from "@/lib/auth/session";
import { sportsTouchesParSeuil } from "@/lib/charge/recalcul";
import { marquerARecalculer, mettreAJourCharge } from "@/lib/charge/recalcul.server";
import { validerNouveauSeuil, type NouveauSeuil } from "@/lib/seuils/validation";
import { creerClientServeur } from "@/lib/supabase/server";

export type EtatAjoutSeuil =
  | { statut: "initial" }
  | { statut: "enregistre"; dateEffet: string }
  | { statut: "erreur"; erreurs: string[] };

/**
 * Enregistre un nouveau seuil daté et ses zones. N'insère que des lignes :
 * les anciens seuils ne sont jamais modifiés ni supprimés.
 * Le formulaire envoie le seuil en JSON dans le champ « donnees ».
 */
export async function ajouterSeuil(
  _etat: EtatAjoutSeuil,
  formulaire: FormData,
): Promise<EtatAjoutSeuil> {
  const utilisateur = await exigerUtilisateur();

  let entree: NouveauSeuil;
  try {
    entree = JSON.parse(String(formulaire.get("donnees") ?? "")) as NouveauSeuil;
  } catch {
    return { statut: "erreur", erreurs: ["Formulaire illisible. Recharge la page."] };
  }

  const resultat = validerNouveauSeuil(entree);
  if (!resultat.ok) return { statut: "erreur", erreurs: resultat.erreurs };

  const supabase = await creerClientServeur();
  const { error } = await supabase.rpc("ajouter_seuil", resultat.parametres);
  if (error) {
    if (error.code === "23505") {
      return {
        statut: "erreur",
        erreurs: [
          entree.sport === "course"
            ? "Un seuil existe déjà à cette date pour la course, le trail ou la randonnée."
            : "Un seuil existe déjà à cette date pour ce sport.",
        ],
      };
    }
    console.error("Ajout de seuil : échec", error.code, error.message);
    return { statut: "erreur", erreurs: ["Enregistrement impossible pour le moment. Réessaie."] };
  }

  // Charge des activités touchées par le nouveau seuil : recalculée après la réponse.
  try {
    await marquerARecalculer(supabase, utilisateur.id, {
      sports: sportsTouchesParSeuil(entree.sport),
      depuis: entree.dateEffet,
    });
    after(() => mettreAJourCharge(supabase, utilisateur.id, 45_000, "nouveau seuil").then(() => undefined));
  } catch (e) {
    console.error("Ajout de seuil : charge non marquée à recalculer", e);
  }

  revalidatePath("/parametres");
  return { statut: "enregistre", dateEffet: entree.dateEffet };
}
