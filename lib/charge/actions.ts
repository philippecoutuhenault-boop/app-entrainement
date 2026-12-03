"use server";

import { revalidatePath } from "next/cache";
import { exigerUtilisateur } from "@/lib/auth/session";
import { avancerRecalculCharge, marquerARecalculer } from "@/lib/charge/recalcul.server";
import { creerClientServeur } from "@/lib/supabase/server";

export type ReponseRecalcul =
  | { ok: true; traitees: number; restantes: number }
  | { ok: false; message: string };

async function executer(toutMarquer: boolean): Promise<ReponseRecalcul> {
  const utilisateur = await exigerUtilisateur();
  const client = await creerClientServeur();
  try {
    if (toutMarquer) await marquerARecalculer(client, utilisateur.id);
    const bilan = await avancerRecalculCharge(client, utilisateur.id);
    revalidatePath("/", "layout");
    return { ok: true, traitees: bilan.traitees, restantes: bilan.restantes };
  } catch (e) {
    console.error("Recalcul de la charge : échec", e);
    return { ok: false, message: "Recalcul impossible pour le moment. Réessaie." };
  }
}

/** Marque toutes les activités à recalculer, puis commence (au plus 40 s). */
export async function lancerRecalculComplet(): Promise<ReponseRecalcul> {
  return executer(true);
}

/** Continue le recalcul (au plus 40 s par appel). */
export async function avancerRecalcul(): Promise<ReponseRecalcul> {
  return executer(false);
}
