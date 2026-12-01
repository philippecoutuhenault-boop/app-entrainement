"use server";

import { revalidatePath } from "next/cache";
import { exigerUtilisateur } from "@/lib/auth/session";
import { resumeSynchro, statutSynchro, type StatutSynchro } from "@/lib/garmin/etat-synchro";
import { lancerSynchroGarmin } from "@/lib/garmin/synchro.server";

export type EtatBoutonSynchro =
  | { statut: "initial" }
  | { statut: "termine"; resultat: StatutSynchro; resume: string; erreurs: string[] }
  | { statut: "erreur"; message: string };

/** Bouton « Synchroniser maintenant » : même synchro que Vercel Cron. */
export async function synchroniserMaintenant(): Promise<EtatBoutonSynchro> {
  await exigerUtilisateur();
  try {
    const r = await lancerSynchroGarmin("manuel");
    revalidatePath("/", "layout");
    return { statut: "termine", resultat: statutSynchro(r), resume: resumeSynchro(r), erreurs: r.erreurs };
  } catch (e) {
    console.error("Synchro Garmin (bouton) : échec", e);
    return { statut: "erreur", message: "Synchro impossible pour le moment. Réessaie." };
  }
}
