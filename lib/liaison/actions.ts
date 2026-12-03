"use server";

import { revalidatePath } from "next/cache";
import { exigerUtilisateur } from "@/lib/auth/session";
import { UUID } from "@/lib/seances/types";
import { creerClientServeur } from "@/lib/supabase/server";

export type ResultatLiaison = { ok: true } | { ok: false; message: string };

/**
 * Liaison manuelle : relie l'activité à la séance (seanceId), ou la délie
 * (seanceId = null). Une activité qui occupait déjà la séance est déliée.
 * Un lien fait à la main n'est jamais modifié par la liaison automatique.
 */
export async function lierManuellement(activiteId: string, seanceId: string | null): Promise<ResultatLiaison> {
  await exigerUtilisateur();
  if (!UUID.test(activiteId)) return { ok: false, message: "Activité introuvable." };
  if (seanceId !== null && !UUID.test(seanceId)) return { ok: false, message: "Séance introuvable." };

  const supabase = await creerClientServeur();
  const { error } = await supabase.rpc("lier_activite_seance", { p_activite: activiteId, p_seance: seanceId });
  if (error) {
    if (error.code === "P0002") {
      return { ok: false, message: error.message.includes("séance") ? "Séance introuvable." : "Activité introuvable." };
    }
    console.error("Liaison manuelle : échec", error.code, error.message);
    return { ok: false, message: "Enregistrement impossible pour le moment. Réessaie." };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}
