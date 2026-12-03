import "server-only";

import { bornesUtc, jourActivite } from "@/lib/calendrier/semaines";
import { sportDesSeuils, type SportActivite } from "@/lib/fit/sport";
import {
  COLONNES_ACTIVITE_CALENDRIER,
  COLONNES_MODELE,
  COLONNES_SEANCE,
  UUID,
  versActiviteCalendrier,
  versModele,
  versSeancePrevue,
  type ActiviteCalendrier,
  type LigneActiviteCalendrier,
  type LigneModele,
  type LigneSeancePrevue,
  type ModeleSeance,
  type SeancePrevue,
} from "@/lib/seances/types";
import type { ZonesParType } from "@/lib/seuils/types";
import { getZonesAt } from "@/lib/seuils/zones-a-date";
import { creerClientServeur } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof creerClientServeur>>;

/** Séances prévues d'une période (jours inclus), par date puis ordre. */
export async function lireSeancesPrevues(debut: string, fin: string, client?: Client): Promise<SeancePrevue[]> {
  const supabase = client ?? (await creerClientServeur());
  const { data, error } = await supabase
    .from("planned_workouts")
    .select(COLONNES_SEANCE)
    .gte("date", debut)
    .lte("date", fin)
    .order("date", { ascending: true })
    .order("ordre", { ascending: true })
    .returns<LigneSeancePrevue[]>();
  if (error) throw new Error(`Lecture des séances prévues impossible : ${error.message}`);
  return (data ?? []).map(versSeancePrevue);
}

/** Activités réalisées d'une période de jours de Toronto (jours inclus). */
export async function lireActivitesCalendrier(debut: string, fin: string): Promise<ActiviteCalendrier[]> {
  const supabase = await creerClientServeur();
  const { de, a } = bornesUtc(debut, fin);
  const { data, error } = await supabase
    .from("activities")
    .select(COLONNES_ACTIVITE_CALENDRIER)
    .gte("debut", de)
    .lt("debut", a)
    .order("debut", { ascending: true })
    .returns<LigneActiviteCalendrier[]>();
  if (error) throw new Error(`Lecture des activités impossible : ${error.message}`);
  return (data ?? [])
    .map(versActiviteCalendrier)
    .filter((x) => {
      const jour = jourActivite(x.debut);
      return jour >= debut && jour <= fin;
    });
}

/** Séances prévues par identifiants (ex. séances liées hors de la période affichée). */
export async function lireSeancesParIds(ids: readonly string[]): Promise<SeancePrevue[]> {
  const valides = ids.filter((id) => UUID.test(id));
  if (valides.length === 0) return [];
  const supabase = await creerClientServeur();
  const { data, error } = await supabase
    .from("planned_workouts")
    .select(COLONNES_SEANCE)
    .in("id", valides)
    .returns<LigneSeancePrevue[]>();
  if (error) throw new Error(`Lecture des séances prévues impossible : ${error.message}`);
  return (data ?? []).map(versSeancePrevue);
}

export async function lireSeancePrevue(id: string): Promise<SeancePrevue | null> {
  if (!UUID.test(id)) return null;
  const supabase = await creerClientServeur();
  const { data, error } = await supabase
    .from("planned_workouts")
    .select(COLONNES_SEANCE)
    .eq("id", id)
    .maybeSingle<LigneSeancePrevue>();
  if (error) throw new Error(`Lecture de la séance impossible : ${error.message}`);
  return data ? versSeancePrevue(data) : null;
}

/** Bibliothèque de séances types, par nom. */
export async function lireModeles(client?: Client): Promise<ModeleSeance[]> {
  const supabase = client ?? (await creerClientServeur());
  const { data, error } = await supabase
    .from("workout_templates")
    .select(COLONNES_MODELE)
    .order("nom", { ascending: true })
    .returns<LigneModele[]>();
  if (error) throw new Error(`Lecture des séances types impossible : ${error.message}`);
  return (data ?? []).map(versModele);
}

export async function lireModele(id: string, client?: Client): Promise<ModeleSeance | null> {
  if (!UUID.test(id)) return null;
  const supabase = client ?? (await creerClientServeur());
  const { data, error } = await supabase
    .from("workout_templates")
    .select(COLONNES_MODELE)
    .eq("id", id)
    .maybeSingle<LigneModele>();
  if (error) throw new Error(`Lecture de la séance type impossible : ${error.message}`);
  return data ? versModele(data) : null;
}

/** Zones en vigueur pour le sport d'une séance à une date (null si le sport n'a pas de seuils). */
export async function lireZonesSeance(sport: SportActivite, date: string): Promise<ZonesParType | null> {
  const s = sportDesSeuils(sport);
  if (!s) return null;
  return (await getZonesAt(s, date, await creerClientServeur()))?.zones ?? null;
}
