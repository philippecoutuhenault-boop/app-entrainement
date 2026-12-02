/**
 * Statistiques cumulées (docs/SPEC.md, « Statistiques cumulées ») : heures, km,
 * D+ et temps par zone FC, par semaine, mois ou année, par sport et au total.
 * Pur, sans accès à la base. Une activité compte dans la période de son jour
 * de début à Toronto; les semaines vont du lundi au dimanche.
 */
import { ajouterJours, ajouterMois, dateLocale, debutMois, debutSemaine } from "@/lib/dates";
import type { SportActivite } from "@/lib/fit/sport";
import type { TempsParZone } from "@/lib/metrics/temps-en-zones";
import { NUMEROS_ZONE, type NumeroZone } from "@/lib/metrics/zones";

export const GRANULARITES = ["semaine", "mois", "annee"] as const;
export type Granularite = (typeof GRANULARITES)[number];

export interface ActiviteStat {
  debut: Date;
  sport: SportActivite;
  dureeS: number;
  distanceM: number | null;
  deniveleM: number | null;
  tempsParZone: TempsParZone | null;
}

export interface Totaux {
  nbActivites: number;
  dureeS: number;
  distanceM: number;
  deniveleM: number;
  /** Secondes par zone FC. */
  zones: Record<NumeroZone, number>;
  /** Secondes avec un flux FC mais sans zones (ex. natation), ou sans signal. */
  sansZone: number;
}

export interface LignePeriode {
  /** Premier jour de la période (AAAA-MM-JJ). */
  cle: string;
  total: Totaux;
  parSport: Partial<Record<SportActivite, Totaux>>;
}

export const totauxVides = (): Totaux => ({
  nbActivites: 0,
  dureeS: 0,
  distanceM: 0,
  deniveleM: 0,
  zones: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
  sansZone: 0,
});

/** Premier jour de la période qui contient ce jour. */
export function clePeriode(jour: string, granularite: Granularite): string {
  switch (granularite) {
    case "semaine":
      return debutSemaine(jour);
    case "mois":
      return debutMois(jour);
    case "annee":
      return `${jour.slice(0, 4)}-01-01`;
  }
}

/** Premier jour de la période suivante. */
export function periodeSuivante(cle: string, granularite: Granularite): string {
  switch (granularite) {
    case "semaine":
      return ajouterJours(cle, 7);
    case "mois":
      return ajouterMois(cle, 1);
    case "annee":
      return `${Number(cle.slice(0, 4)) + 1}-01-01`;
  }
}

/** Libellé affiché : « 2026-11-30 » (semaine du lundi), « 2026-11 », « 2026 ». */
export function libellePeriode(cle: string, granularite: Granularite): string {
  if (granularite === "mois") return cle.slice(0, 7);
  if (granularite === "annee") return cle.slice(0, 4);
  return cle;
}

/** Clés de toutes les périodes de [debut, fin], de la plus ancienne à la plus récente. */
export function periodesEntre(debut: string, fin: string, granularite: Granularite): string[] {
  const cles: string[] = [];
  for (let c = clePeriode(debut, granularite); c <= fin; c = periodeSuivante(c, granularite)) cles.push(c);
  return cles;
}

function ajouter(t: Totaux, a: ActiviteStat) {
  t.nbActivites += 1;
  t.dureeS += a.dureeS;
  t.distanceM += a.distanceM ?? 0;
  t.deniveleM += a.deniveleM ?? 0;
  const fc = a.tempsParZone?.fc;
  if (fc) {
    for (const n of NUMEROS_ZONE) t.zones[n] += fc[`${n}`] ?? 0;
    t.sansZone += a.tempsParZone?.sans_signal ?? 0;
  } else if (a.tempsParZone) {
    t.sansZone += a.tempsParZone.avec_signal + a.tempsParZone.sans_signal;
  }
}

/**
 * Totaux par période. Avec « bornes », toutes les périodes de l'intervalle sont
 * présentes (à zéro s'il n'y a pas d'activité) et les activités hors bornes
 * sont ignorées. Lignes de la plus récente à la plus ancienne.
 */
export function agreger(
  activites: readonly ActiviteStat[],
  granularite: Granularite,
  bornes?: { debut: string; fin: string },
): LignePeriode[] {
  const lignes = new Map<string, LignePeriode>();
  const ligne = (cle: string) => {
    let l = lignes.get(cle);
    if (!l) {
      l = { cle, total: totauxVides(), parSport: {} };
      lignes.set(cle, l);
    }
    return l;
  };
  if (bornes) for (const c of periodesEntre(bornes.debut, bornes.fin, granularite)) ligne(c);

  for (const a of activites) {
    const jour = dateLocale(a.debut);
    if (bornes && (jour < bornes.debut || jour > bornes.fin)) continue;
    const l = ligne(clePeriode(jour, granularite));
    ajouter(l.total, a);
    ajouter((l.parSport[a.sport] ??= totauxVides()), a);
  }
  return [...lignes.values()].sort((x, y) => y.cle.localeCompare(x.cle));
}

/** Totaux d'une ligne pour un sport, ou le total si sport vaut null. */
export function totauxDe(ligne: LignePeriode, sport: SportActivite | null): Totaux {
  return sport === null ? ligne.total : (ligne.parSport[sport] ?? totauxVides());
}

/** Somme de plusieurs totaux (ex. ligne « Total » du tableau). */
export function sommer(liste: readonly Totaux[]): Totaux {
  const s = totauxVides();
  for (const t of liste) {
    s.nbActivites += t.nbActivites;
    s.dureeS += t.dureeS;
    s.distanceM += t.distanceM;
    s.deniveleM += t.deniveleM;
    s.sansZone += t.sansZone;
    for (const n of NUMEROS_ZONE) s.zones[n] += t.zones[n];
  }
  return s;
}

/** Heures avec une décimale, ex. 5400 s → « 1,5 ». */
export function formaterHeures(secondes: number): string {
  return new Intl.NumberFormat("fr-CA", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(secondes / 3600);
}
