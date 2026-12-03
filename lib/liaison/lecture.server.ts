import "server-only";

import { bornesUtc } from "@/lib/calendrier/semaines";
import { dateLocale } from "@/lib/dates";
import type { SousSport, SportActivite } from "@/lib/fit/sport";
import {
  libelleActivite,
  libelleSeance,
  optionsActivites,
  optionsSeances,
  periodeAutour,
  type ActiviteOption,
  type EtatLiaison,
  type SeanceOption,
} from "@/lib/liaison/options";
import type { Liaison } from "@/lib/metrics/liaison";
import { creerClientServeur } from "@/lib/supabase/server";

interface LigneSeance {
  id: string;
  date: string;
  ordre: number;
  titre: string;
  sport: string;
  duree_prevue_s: number | null;
}

interface LigneActivite {
  id: string;
  debut: string;
  sport: string;
  sous_sport: string | null;
  duree_s: number;
  planned_workout_id: string | null;
  liaison: string | null;
}

const COLONNES_SEANCE = "id, date, ordre, titre, sport, duree_prevue_s";
const COLONNES_ACTIVITE = "id, debut, sport, sous_sport, duree_s, planned_workout_id, liaison";

export const estLiaison = (v: unknown): v is Liaison => v === "auto" || v === "manuel";

const versSeance = (l: LigneSeance): SeanceOption => ({
  id: l.id,
  date: l.date,
  ordre: l.ordre,
  titre: l.titre,
  sport: l.sport as SportActivite,
  dureeS: l.duree_prevue_s,
});

const versActivite = (l: LigneActivite): ActiviteOption => ({
  id: l.id,
  debut: new Date(l.debut),
  sport: l.sport as SportActivite,
  sousSport: l.sous_sport as SousSport | null,
  dureeS: l.duree_s,
  seanceId: l.planned_workout_id,
  liaison: estLiaison(l.liaison) ? l.liaison : null,
});

/** Séance liée à une activité et séances proposées (± 3 jours, tous sports). */
export async function lireLiaisonActivite(a: {
  id: string;
  debut: Date;
  sport: SportActivite;
  seanceId: string | null;
  liaison: Liaison | null;
}): Promise<EtatLiaison> {
  const supabase = await creerClientServeur();
  const jour = dateLocale(a.debut);
  const { debut, fin } = periodeAutour(jour);
  const { data: seances, error } = await supabase
    .from("planned_workouts")
    .select(COLONNES_SEANCE)
    .gte("date", debut)
    .lte("date", fin)
    .order("date", { ascending: true })
    .returns<LigneSeance[]>();
  if (error) throw new Error(`Lecture des séances impossible : ${error.message}`);
  const liste = (seances ?? []).map(versSeance);

  // Séance liée hors de la période (déplacée depuis) : lue à part.
  let liee = a.seanceId ? (liste.find((s) => s.id === a.seanceId) ?? null) : null;
  if (a.seanceId && !liee) {
    const { data } = await supabase.from("planned_workouts").select(COLONNES_SEANCE).eq("id", a.seanceId).maybeSingle<LigneSeance>();
    liee = data ? versSeance(data) : null;
  }

  // Séances de la période déjà liées à une autre activité.
  const occupeesPar = new Map<string, string>();
  if (liste.length) {
    const { data: liens, error: e2 } = await supabase
      .from("activities")
      .select(COLONNES_ACTIVITE)
      .in("planned_workout_id", liste.map((s) => s.id))
      .neq("id", a.id)
      .returns<LigneActivite[]>();
    if (e2) throw new Error(`Lecture des liens impossible : ${e2.message}`);
    for (const l of liens ?? []) {
      if (l.planned_workout_id) occupeesPar.set(l.planned_workout_id, libelleActivite(versActivite(l)));
    }
  }

  return {
    liee: liee ? { id: liee.id, libelle: libelleSeance(liee), lien: `/calendrier/seance/${liee.id}` } : null,
    liaison: a.liaison,
    comparaison: liee ? `/calendrier/comparaison/${a.id}` : null,
    options: optionsSeances({ jour, sport: a.sport, seanceId: a.seanceId }, liste, occupeesPar),
  };
}

/** Activité liée à une séance et activités proposées (± 3 jours, tous sports). */
export async function lireLiaisonSeance(s: { id: string; date: string; sport: SportActivite }): Promise<EtatLiaison> {
  const supabase = await creerClientServeur();
  const { debut, fin } = periodeAutour(s.date);
  const { de, a } = bornesUtc(debut, fin);
  const [{ data: activites, error }, { data: lien, error: e2 }] = await Promise.all([
    supabase
      .from("activities")
      .select(COLONNES_ACTIVITE)
      .gte("debut", de)
      .lt("debut", a)
      .order("debut", { ascending: true })
      .returns<LigneActivite[]>(),
    supabase.from("activities").select(COLONNES_ACTIVITE).eq("planned_workout_id", s.id).maybeSingle<LigneActivite>(),
  ]);
  if (error || e2) throw new Error(`Lecture des activités impossible : ${(error ?? e2)!.message}`);
  const liste = (activites ?? [])
    .map(versActivite)
    .filter((x) => {
      const j = dateLocale(x.debut);
      return j >= debut && j <= fin;
    });

  // Titres des autres séances liées aux activités proposées.
  const autres = [...new Set(liste.flatMap((x) => (x.seanceId && x.seanceId !== s.id ? [x.seanceId] : [])))];
  const titres = new Map<string, string>();
  if (autres.length) {
    const { data } = await supabase.from("planned_workouts").select("id, titre").in("id", autres).returns<{ id: string; titre: string }[]>();
    for (const t of data ?? []) titres.set(t.id, t.titre);
  }

  const liee = lien ? versActivite(lien) : null;
  return {
    liee: liee ? { id: liee.id, libelle: libelleActivite(liee), lien: `/activites/${liee.id}` } : null,
    liaison: liee?.liaison ?? null,
    comparaison: liee ? `/calendrier/comparaison/${liee.id}` : null,
    options: optionsActivites(s, liste, titres),
  };
}
