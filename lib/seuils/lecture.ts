import "server-only";

import { aujourdhui } from "@/lib/dates";
import { organiserParSport } from "@/lib/seuils/organiser";
import {
  COLONNES_SEUIL,
  COLONNES_ZONE,
  versSeuilAvecZones,
  type LigneSeuil,
} from "@/lib/seuils/types";
import { SPORTS_PARAMETRES } from "@/lib/seuils/validation";
import { creerClientServeur } from "@/lib/supabase/server";

/** Seuils de course, vélo et natation de l'utilisateur connecté, avec leurs zones. */
export async function lireSeuilsParametres() {
  const supabase = await creerClientServeur();
  const { data, error } = await supabase
    .from("thresholds")
    .select(`${COLONNES_SEUIL}, zones (${COLONNES_ZONE})`)
    .in("sport", [...SPORTS_PARAMETRES])
    .order("date_effet", { ascending: false })
    .returns<LigneSeuil[]>();
  if (error) throw new Error(`Lecture des seuils impossible : ${error.message}`);

  const date = aujourdhui();
  return { date, parSport: organiserParSport((data ?? []).map(versSeuilAvecZones), date) };
}
