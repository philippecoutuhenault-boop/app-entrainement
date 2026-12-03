import "server-only";

import { cache } from "react";
import { lireDonneesCharge } from "@/lib/charge/lecture.server";
import { estimerChargeSeance } from "@/lib/charge/seances";
import { totauxSemaine, type TotauxSemaine } from "@/lib/calendrier/totaux";
import {
  prevuDe,
  prevuesDuJour,
  prevuesNonLiees,
  realiseesDuJour,
  versCartePrevue,
  versCarteRealisee,
  type CartePrevue,
  type CarteRealisee,
} from "@/lib/calendrier/vue";
import { coursesAVenir, type CourseAVenir } from "@/lib/courses/compte-a-rebours";
import { ajouterJours, aujourdhui } from "@/lib/dates";
import { dateExpirationDesMetadonnees, etatExpiration, type EtatExpiration } from "@/lib/garmin/expiration";
import { lireResultatSynchro } from "@/lib/garmin/etat-synchro";
import { lireEtatImport, STATUTS_A_REPRENDRE, type EtatImport } from "@/lib/garmin/import-historique";
import type { ResultatSynchro } from "@/lib/garmin/synchro";
import { projeterForme, type FormeReelle, type SeanceProjetee } from "@/lib/metrics/charge/projection";
import type { TempsParZone } from "@/lib/metrics/temps-en-zones";
import {
  COLONNES_ACTIVITE_CALENDRIER,
  COLONNES_SEANCE,
  versActiviteCalendrier,
  versSeancePrevue,
  type ActiviteCalendrier,
  type LigneActiviteCalendrier,
  type LigneSeancePrevue,
} from "@/lib/seances/types";
import { pointsGraphique, tuilesForme, type PointGraphique, type Tuiles } from "@/lib/tableau-de-bord/forme";
import { bornesSemaine, dernieresSemaines, type BornesSemaine } from "@/lib/tableau-de-bord/semaine";
import {
  historiqueSemaines,
  indicateursCharge,
  minutesParZone,
  type ActiviteSemaine,
  type IndicateursCharge,
  type MinutesParZone,
  type SemaineHistorique,
} from "@/lib/tableau-de-bord/semaines";
import { creerClientServeur } from "@/lib/supabase/server";

/*
 * Données du tableau de bord. Chaque bloc appelle une seule fonction
 * « charger… » qui renvoie des données déjà calculées (rien de lourd dans le
 * navigateur). Les lectures communes à plusieurs blocs sont mises en commun
 * pour la requête avec cache() de React : chacune ne part qu'une fois.
 */

/** Nombre de semaines de l'histogramme (la semaine en cours comprise). */
export const NB_SEMAINES = 8;
/** Jours de daily_metrics lus : 90 jours du graphique + 7 pour l'écart du premier jour. */
const JOURS_METRIQUES = 97;
/** Jours de séances prévues lus après aujourd'hui (projection). */
const JOURS_PREVUS = 14;

type Num = number | string | null;
const nombre = (v: Num) => (v === null ? null : Number(v));

/** Client de session et jour de Toronto (lu après l'accès aux cookies : rendu dynamique). */
const contexte = cache(async () => {
  const supabase = await creerClientServeur();
  const jour = aujourdhui();
  return { supabase, jour, semaine: bornesSemaine(jour) };
});

const lireUtilisateur = cache(async () => {
  const { supabase } = await contexte();
  const { data } = await supabase.auth.getUser();
  return data.user;
});

interface LigneMetrique {
  date: string;
  charge: Num;
  ctl: Num;
  atl: Num;
  tsb: Num;
  acwr: Num;
  monotonie: Num;
}

/** daily_metrics (total) des 97 derniers jours, jusqu'à aujourd'hui. */
const lireMetriques = cache(async () => {
  const { supabase, jour } = await contexte();
  const { data, error } = await supabase
    .from("daily_metrics")
    .select("date, charge, ctl, atl, tsb, acwr, monotonie")
    .eq("sport", "total")
    .gte("date", ajouterJours(jour, -(JOURS_METRIQUES - 1)))
    .lte("date", jour)
    .order("date", { ascending: true })
    .returns<LigneMetrique[]>();
  if (error) throw new Error(`Lecture de daily_metrics impossible : ${error.message}`);
  return (data ?? []).map((l) => ({
    date: l.date,
    charge: nombre(l.charge) ?? 0,
    ctl: nombre(l.ctl) ?? 0,
    atl: nombre(l.atl) ?? 0,
    tsb: nombre(l.tsb) ?? 0,
    acwr: nombre(l.acwr),
    monotonie: nombre(l.monotonie),
  }));
});

type ActiviteTableau = ActiviteCalendrier & { tempsParZone: TempsParZone | null };

/** Activités des 8 dernières semaines (lundi 00:00 → dimanche 23:59, Toronto). */
const lireActivites = cache(async (): Promise<ActiviteTableau[]> => {
  const { supabase, jour, semaine } = await contexte();
  const premier = bornesSemaine(dernieresSemaines(jour, NB_SEMAINES)[0]!);
  const { data, error } = await supabase
    .from("activities")
    .select(`${COLONNES_ACTIVITE_CALENDRIER}, temps_par_zone`)
    .gte("debut", premier.debut.toISOString())
    .lte("debut", semaine.fin.toISOString())
    .order("debut", { ascending: true })
    .returns<(LigneActiviteCalendrier & { temps_par_zone: TempsParZone | null })[]>();
  if (error) throw new Error(`Lecture des activités impossible : ${error.message}`);
  return (data ?? []).map((l) => ({ ...versActiviteCalendrier(l), tempsParZone: l.temps_par_zone }));
});

/** Séances prévues du lundi de la semaine à aujourd'hui + 14 jours, avec leur charge estimée. */
const lireSeances = cache(async (): Promise<CartePrevue[]> => {
  const { supabase, jour, semaine } = await contexte();
  const fin = ajouterJours(jour, JOURS_PREVUS);
  const [{ data, error }, donnees] = await Promise.all([
    supabase
      .from("planned_workouts")
      .select(COLONNES_SEANCE)
      .gte("date", semaine.lundi)
      .lte("date", fin > semaine.dimanche ? fin : semaine.dimanche)
      .order("date", { ascending: true })
      .order("ordre", { ascending: true })
      .returns<LigneSeancePrevue[]>(),
    lireDonneesCharge(),
  ]);
  if (error) throw new Error(`Lecture des séances prévues impossible : ${error.message}`);
  return (data ?? []).map(versSeancePrevue).map((s) => versCartePrevue(s, estimerChargeSeance(s, donnees)));
});

/** Courses depuis 89 jours (repères du graphique) et à venir. */
const lireCourses = cache(async (): Promise<CourseAVenir[]> => {
  const { supabase, jour } = await contexte();
  const { data, error } = await supabase
    .from("races")
    .select("nom, date, date_approximative, priorite, objectif")
    .gte("date", ajouterJours(jour, -89))
    .order("date", { ascending: true })
    .returns<{ nom: string; date: string; date_approximative: boolean; priorite: "A" | "B" | "C"; objectif: string | null }[]>();
  if (error) throw new Error(`Lecture des courses impossible : ${error.message}`);
  return (data ?? []).map((l) => ({
    nom: l.nom,
    date: l.date,
    dateApproximative: l.date_approximative,
    priorite: l.priorite,
    objectif: l.objectif,
  }));
});

const cartesRealisees = (activites: readonly ActiviteTableau[], seances: readonly CartePrevue[]): CarteRealisee[] => {
  const parId = new Map(seances.map((s) => [s.id, s]));
  return activites.map((a) => versCarteRealisee(a, a.seanceId ? prevuDe(parId.get(a.seanceId)) : null));
};

/** Une charge inconnue ou pas encore calculée n'est jamais comptée comme 0. */
const chargeConnue = (a: ActiviteCalendrier) =>
  a.methodeCharge === null || a.methodeCharge === "inconnue" ? null : a.charge;

const versActiviteSemaine = (a: ActiviteTableau): ActiviteSemaine => ({
  debut: a.debut,
  sport: a.sport,
  dureeS: a.dureeS,
  charge: chargeConnue(a),
  tempsParZone: a.tempsParZone,
});

/* ---------- Blocs ---------- */

export interface BlocAujourdhui {
  jour: string;
  prevues: CartePrevue[];
  realisees: CarteRealisee[];
}

/** 1. Séances du jour : comme au calendrier (une séance liée = une seule carte). */
export async function chargerAujourdhui(): Promise<BlocAujourdhui> {
  const [{ jour }, seances, activites] = await Promise.all([contexte(), lireSeances(), lireActivites()]);
  const realisees = realiseesDuJour(cartesRealisees(activites, seances), jour);
  return { jour, prevues: prevuesNonLiees(prevuesDuJour(seances, jour), realisees), realisees };
}

export interface BlocForme {
  jour: string;
  tuiles: Tuiles | null;
  points: PointGraphique[];
  /** Courses dans la fenêtre du graphique. */
  courses: { nom: string; date: string; priorite: "A" | "B" | "C" }[];
  /** Séances prévues sans charge estimée (comptées 0 dans la projection). */
  seancesSansCharge: number;
}

/** 2. Forme, fatigue, fraîcheur : tuiles, 90 jours et projection de 14 jours. */
export async function chargerForme(): Promise<BlocForme> {
  const [{ jour }, metriques, seances, activites, courses] = await Promise.all([
    contexte(),
    lireMetriques(),
    lireSeances(),
    lireActivites(),
    lireCourses(),
  ]);
  const reel: FormeReelle[] = metriques.map(({ date, charge, ctl, atl, tsb }) => ({ date, charge, ctl, atl, tsb }));
  const liees = new Set(activites.flatMap((a) => (a.seanceId ? [a.seanceId] : [])));
  const aProjeter: SeanceProjetee[] = seances.map((s) => ({ date: s.date, charge: s.charge, liee: liees.has(s.id) }));
  const projection = projeterForme(reel, aProjeter, jour);
  const points = pointsGraphique(reel, projection.points, jour);
  const debut = points[0]?.date ?? jour;
  const fin = points[points.length - 1]?.date ?? jour;
  return {
    jour,
    tuiles: tuilesForme(reel, jour),
    points,
    courses: courses
      .filter((c) => c.date >= debut && c.date <= fin)
      .map(({ nom, date, priorite }) => ({ nom, date, priorite })),
    seancesSansCharge: projection.seancesSansCharge,
  };
}

/** Totaux de la semaine en cours (prévu et réalisé), comme au calendrier. */
const lireTotauxSemaine = cache(async (): Promise<{ semaine: BornesSemaine; totaux: TotauxSemaine }> => {
  const [{ semaine }, seances, activites] = await Promise.all([contexte(), lireSeances(), lireActivites()]);
  const totaux = totauxSemaine(
    semaine.lundi,
    seances.map((s) => ({ ...s, chargeIncomplete: s.chargePartielle })),
    activites.map((a) => ({ ...a, charge: chargeConnue(a) })),
  );
  return { semaine, totaux };
});

export interface BlocChargeSemaine {
  lundi: string;
  dimanche: string;
  realisee: { charge: number; incompletes: number };
  prevue: { charge: number; incompletes: number };
  indicateurs: IndicateursCharge | null;
  jour: string;
}

/** 3. Charge réalisée et prévue de la semaine, ACWR et monotonie (7 derniers jours). */
export async function chargerChargeSemaine(): Promise<BlocChargeSemaine> {
  const [{ jour }, { semaine, totaux }, metriques] = await Promise.all([contexte(), lireTotauxSemaine(), lireMetriques()]);
  return {
    lundi: semaine.lundi,
    dimanche: semaine.dimanche,
    realisee: { charge: totaux.realise.total.charge, incompletes: totaux.realise.total.chargesIncompletes },
    prevue: { charge: totaux.prevu.total.charge, incompletes: totaux.prevu.total.chargesIncompletes },
    indicateurs: indicateursCharge(metriques, jour),
    jour,
  };
}

export interface BlocVolume {
  lundi: string;
  dimanche: string;
  totaux: TotauxSemaine;
}

/** 4. Volume de la semaine (heures, km, D+), réalisé et prévu, par sport et au total. */
export async function chargerVolume(): Promise<BlocVolume> {
  const { semaine, totaux } = await lireTotauxSemaine();
  return { lundi: semaine.lundi, dimanche: semaine.dimanche, totaux };
}

/** 5. Temps par zone FC de la semaine. */
export async function chargerZones(): Promise<{ lundi: string; dimanche: string; minutes: MinutesParZone }> {
  const [{ semaine }, activites] = await Promise.all([contexte(), lireActivites()]);
  return {
    lundi: semaine.lundi,
    dimanche: semaine.dimanche,
    minutes: minutesParZone(activites.map(versActiviteSemaine), semaine.lundi),
  };
}

/** 6. Les 8 dernières semaines : heures par sport et charge. */
export async function chargerHuitSemaines(): Promise<SemaineHistorique[]> {
  const [{ jour }, activites] = await Promise.all([contexte(), lireActivites()]);
  return historiqueSemaines(activites.map(versActiviteSemaine), dernieresSemaines(jour, NB_SEMAINES));
}

export interface BlocCoursesSynchro {
  jour: string;
  courses: CourseAVenir[];
  synchro: ResultatSynchro | null;
  cle: EtatExpiration;
  /** Import de l'historique Garmin en cours ou en pause, sinon null. */
  importEnCours: EtatImport | null;
}

const importActif = (e: EtatImport | null) => (e && STATUTS_A_REPRENDRE.includes(e.statut) ? e : null);

/** 7. Comptes à rebours et état de la dernière synchro Garmin. */
export async function chargerCoursesSynchro(): Promise<BlocCoursesSynchro> {
  const [{ jour }, courses, utilisateur] = await Promise.all([contexte(), lireCourses(), lireUtilisateur()]);
  return {
    jour,
    courses: coursesAVenir(courses, jour),
    synchro: lireResultatSynchro(utilisateur?.app_metadata),
    cle: etatExpiration(dateExpirationDesMetadonnees(utilisateur?.user_metadata), jour),
    importEnCours: importActif(lireEtatImport(utilisateur?.app_metadata)),
  };
}
