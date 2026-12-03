import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { ErreurBase } from "@/lib/activites/erreur-base";
import { creerDepotCharge } from "@/lib/charge/depot-supabase";
import { traiterChargesEnAttente, type BilanRecalcul } from "@/lib/charge/recalcul";
import { bornesUtc } from "@/lib/calendrier/semaines";
import type { SportActivite } from "@/lib/fit/sport";

/**
 * Temps de travail d'un appel du bouton « Recalculer toute la charge ».
 * Vercel coupe la fonction à 60 s (maxDuration de la page Paramètres).
 */
export const BUDGET_RECALCUL_MS = 40_000;

/**
 * Met à jour la charge après une synchro, un import ou un changement de seuil,
 * sans jamais faire échouer l'appelant. Avec « reconstruire », daily_metrics
 * est reconstruite même sans nouvelle activité (prolongée jusqu'à aujourd'hui).
 */
export async function mettreAJourCharge(
  client: SupabaseClient,
  userId: string,
  budgetMs: number,
  contexte: string,
  options: { reconstruire?: boolean } = {},
): Promise<BilanRecalcul | null> {
  try {
    return await traiterChargesEnAttente(creerDepotCharge(client, userId), { budgetMs, reconstruire: options.reconstruire });
  } catch (e) {
    console.error(`Charge (${contexte}) : mise à jour impossible`, e);
    return null;
  }
}

/**
 * Marque la charge des activités à recalculer (methode_charge vide). Filtres
 * facultatifs : sports, et activités à partir d'un jour de Toronto.
 */
export async function marquerARecalculer(
  client: SupabaseClient,
  userId: string,
  filtre: { sports?: readonly SportActivite[]; depuis?: string } = {},
): Promise<void> {
  let requete = client.from("activities").update({ methode_charge: null }).eq("user_id", userId);
  if (filtre.sports) requete = requete.in("sport", [...filtre.sports]);
  if (filtre.depuis) requete = requete.gte("debut", bornesUtc(filtre.depuis, filtre.depuis).de);
  const { error } = await requete;
  if (error) throw new ErreurBase(error.code, error.message, error.details);
}

/** Un appel du recalcul complet : activités en attente puis daily_metrics, toujours reconstruite. */
export async function avancerRecalculCharge(client: SupabaseClient, userId: string): Promise<BilanRecalcul> {
  return traiterChargesEnAttente(creerDepotCharge(client, userId), {
    budgetMs: BUDGET_RECALCUL_MS,
    reconstruire: true,
  });
}
