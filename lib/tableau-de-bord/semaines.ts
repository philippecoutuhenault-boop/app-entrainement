/**
 * Blocs hebdomadaires du tableau de bord : temps par zone de la semaine,
 * 8 dernières semaines (heures par sport et charge), ACWR et monotonie.
 * Pur, sans accès à la base. Semaines du lundi au dimanche; une activité
 * compte dans la semaine de son jour de début à Toronto.
 */
import { ajouterJours } from "@/lib/dates";
import { jourActivite } from "@/lib/calendrier/semaines";
import type { SportActivite } from "@/lib/fit/sport";
import { alerteAcwr, alerteMonotonie } from "@/lib/metrics/charge/acwr";
import type { TempsParZone } from "@/lib/metrics/temps-en-zones";
import { NUMEROS_ZONE, type NumeroZone } from "@/lib/metrics/zones";
import { GROUPES_COULEUR_SPORT, groupeCouleur, type GroupeCouleurSport } from "@/lib/theme/palette";

export interface ActiviteSemaine {
  debut: Date;
  sport: SportActivite;
  dureeS: number;
  /** null = inconnue ou pas encore calculée (jamais comptée comme 0). */
  charge: number | null;
  tempsParZone: TempsParZone | null;
}

export interface MinutesParZone {
  zones: Record<NumeroZone, number>;
  /** Minutes sans zone FC (pas de signal, ou sport sans zones). */
  sansZone: number;
  /** Total des minutes en zone. */
  total: number;
}

const dansLaSemaine = (lundi: string, a: { debut: Date }) => {
  const j = jourActivite(a.debut);
  return j >= lundi && j <= ajouterJours(lundi, 6);
};

/** Minutes par zone FC de la semaine (arrondies à la minute). */
export function minutesParZone(activites: readonly ActiviteSemaine[], lundi: string): MinutesParZone {
  const secondes: Record<NumeroZone, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let sansZone = 0;
  for (const a of activites) {
    if (!dansLaSemaine(lundi, a)) continue;
    const t = a.tempsParZone;
    if (t?.fc) {
      for (const n of NUMEROS_ZONE) secondes[n] += t.fc[`${n}`] ?? 0;
      sansZone += t.sans_signal;
    } else {
      sansZone += t ? t.avec_signal + t.sans_signal : a.dureeS;
    }
  }
  const zones = Object.fromEntries(NUMEROS_ZONE.map((n) => [n, Math.round(secondes[n] / 60)])) as Record<NumeroZone, number>;
  return { zones, sansZone: Math.round(sansZone / 60), total: NUMEROS_ZONE.reduce((s, n) => s + zones[n], 0) };
}

export interface SemaineHistorique {
  lundi: string;
  /** Heures par groupe de couleur de sport (vélo route et home-trainer ensemble). */
  heures: Record<GroupeCouleurSport, number>;
  heuresTotal: number;
  /** Somme des charges connues (unité TSS). */
  charge: number;
  /** Activités dont la charge est inconnue ou pas encore calculée : la charge est un minimum. */
  chargesInconnues: number;
}

const r2 = (x: number) => Math.round(x * 100) / 100;

/** Volume (heures) par sport et charge de chaque semaine (lundis donnés, dans l'ordre). */
export function historiqueSemaines(activites: readonly ActiviteSemaine[], lundis: readonly string[]): SemaineHistorique[] {
  return lundis.map((lundi) => {
    const heures = Object.fromEntries(GROUPES_COULEUR_SPORT.map((g) => [g, 0])) as Record<GroupeCouleurSport, number>;
    let secondes = 0;
    let charge = 0;
    let chargesInconnues = 0;
    for (const a of activites) {
      if (!dansLaSemaine(lundi, a)) continue;
      heures[groupeCouleur(a.sport)] += a.dureeS / 3600;
      secondes += a.dureeS;
      if (a.charge === null) chargesInconnues += 1;
      else charge += a.charge;
    }
    for (const g of GROUPES_COULEUR_SPORT) heures[g] = r2(heures[g]);
    return { lundi, heures, heuresTotal: r2(secondes / 3600), charge: Math.round(charge), chargesInconnues };
  });
}

/** Groupes de sport présents dans l'historique (ordre fixe des couleurs, jamais réordonné). */
export function groupesPresents(semaines: readonly SemaineHistorique[]): GroupeCouleurSport[] {
  return GROUPES_COULEUR_SPORT.filter((g) => semaines.some((s) => s.heures[g] > 0));
}

export interface IndicateursCharge {
  /** Date de la valeur (AAAA-MM-JJ). */
  date: string;
  acwr: number | null;
  monotonie: number | null;
  /** Faits : valeur au-dessus du repère (1,5 et 2,0). */
  acwrAuDessus: boolean;
  monotonieAuDessus: boolean;
}

/** ACWR et monotonie (7 derniers jours) de la dernière ligne réelle jusqu'à aujourd'hui. */
export function indicateursCharge(
  lignes: readonly { date: string; acwr: number | null; monotonie: number | null }[],
  aujourdhui: string,
): IndicateursCharge | null {
  const derniere = lignes
    .filter((l) => l.date <= aujourdhui)
    .reduce<(typeof lignes)[number] | null>((m, l) => (!m || l.date > m.date ? l : m), null);
  if (!derniere) return null;
  return {
    date: derniere.date,
    acwr: derniere.acwr,
    monotonie: derniere.monotonie,
    acwrAuDessus: alerteAcwr(derniere.acwr),
    monotonieAuDessus: alerteMonotonie(derniere.monotonie),
  };
}
