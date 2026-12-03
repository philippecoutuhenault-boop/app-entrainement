import "server-only";

import type { DonneesCharge } from "@/lib/charge/seances";
import { COLONNES_SEUIL, COLONNES_ZONE, versSeuilAvecZones, type LigneSeuil } from "@/lib/seuils/types";
import { creerClientServeur } from "@/lib/supabase/server";

/**
 * Seuils (avec zones) et FC au repos de l'utilisateur connecté, pour estimer la
 * charge des séances prévues. Les FC au repos des 400 derniers jours suffisent
 * (moyenne sur 30 jours; dernière valeur connue pour le futur).
 */
export async function lireDonneesCharge(): Promise<DonneesCharge> {
  const supabase = await creerClientServeur();
  const [seuils, sante] = await Promise.all([
    supabase
      .from("thresholds")
      .select(`${COLONNES_SEUIL}, zones (${COLONNES_ZONE})`)
      .returns<LigneSeuil[]>(),
    supabase
      .from("wellness_daily")
      .select("date, fc_repos")
      .not("fc_repos", "is", null)
      .order("date", { ascending: false })
      .limit(400)
      .returns<{ date: string; fc_repos: number | null }[]>(),
  ]);
  if (seuils.error) throw new Error(`Lecture des seuils impossible : ${seuils.error.message}`);
  if (sante.error) throw new Error(`Lecture de la FC au repos impossible : ${sante.error.message}`);
  return {
    seuils: (seuils.data ?? []).map(versSeuilAvecZones),
    fcRepos: (sante.data ?? []).map((l) => ({ date: l.date, fcRepos: l.fc_repos })),
  };
}

/** Activités dont la charge n'est pas encore calculée (utilisateur connecté). */
export async function compterChargesEnAttente(): Promise<number> {
  const supabase = await creerClientServeur();
  const { count, error } = await supabase
    .from("activities")
    .select("id", { count: "exact", head: true })
    .is("methode_charge", null);
  if (error) throw new Error(`Lecture des activités impossible : ${error.message}`);
  return count ?? 0;
}
