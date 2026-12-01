import type { SupabaseClient } from "@supabase/supabase-js";
import { dateLocale, estDateValide } from "@/lib/dates";
import type { Sport } from "@/lib/metrics/zones";
import {
  COLONNES_SEUIL,
  COLONNES_ZONE,
  versSeuilAvecZones,
  type LigneSeuil,
  type SeuilAvecZones,
} from "@/lib/seuils/types";

/**
 * Zones en vigueur pour un sport à une date : celles du seuil dont la date
 * d'effet est la plus récente sans dépasser cette date. null si aucun seuil
 * n'est encore en vigueur.
 *
 * date : AAAA-MM-JJ, ou un instant (converti en jour local America/Toronto,
 * ex. le début d'une activité).
 * client : client Supabase à utiliser (serveur avec session soumis à la RLS,
 * ou admin pour la synchro sans session).
 */
export async function getZonesAt(
  sport: Sport,
  date: string | Date,
  client: SupabaseClient,
): Promise<SeuilAvecZones | null> {
  const jour = typeof date === "string" ? date : dateLocale(date);
  if (!estDateValide(jour)) {
    throw new RangeError(`Date invalide : ${jour} (format attendu AAAA-MM-JJ)`);
  }

  const { data, error } = await client
    .from("thresholds")
    .select(`${COLONNES_SEUIL}, zones (${COLONNES_ZONE})`)
    .eq("sport", sport)
    .lte("date_effet", jour)
    .order("date_effet", { ascending: false })
    .limit(1)
    .maybeSingle<LigneSeuil>();

  if (error) {
    throw new Error(`Lecture des seuils impossible : ${error.message}`);
  }
  return data ? versSeuilAvecZones(data) : null;
}
