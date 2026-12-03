/**
 * FC au repos à une date. Pur, sans accès à la base.
 * Celle du jour dans wellness_daily, sinon la moyenne des 30 jours qui
 * précèdent. Pour une date sans aucune donnée dans ces 30 jours (ex. une
 * séance planifiée dans le futur), la dernière moyenne sur 30 jours connue.
 */
import { ajouterJours } from "@/lib/dates";

export interface FcReposJour {
  /** AAAA-MM-JJ */
  date: string;
  fcRepos: number | null;
}

export const JOURS_MOYENNE_FC_REPOS = 30;

function moyenneAvant(jours: readonly FcReposJour[], date: string, inclure: boolean): number | null {
  const debut = ajouterJours(date, -JOURS_MOYENNE_FC_REPOS);
  const valeurs = jours
    .filter((j) => j.fcRepos !== null && j.date >= debut && (inclure ? j.date <= date : j.date < date))
    .map((j) => j.fcRepos as number);
  return valeurs.length ? valeurs.reduce((a, b) => a + b, 0) / valeurs.length : null;
}

export function fcReposA(jours: readonly FcReposJour[], date: string): number | null {
  const duJour = jours.find((j) => j.date === date && j.fcRepos !== null);
  if (duJour) return duJour.fcRepos;
  const moyenne = moyenneAvant(jours, date, false);
  if (moyenne !== null) return moyenne;
  // Dernière moyenne connue : 30 jours qui finissent à la dernière donnée avant la date.
  let derniere: string | null = null;
  for (const j of jours) {
    if (j.fcRepos !== null && j.date < date && (derniere === null || j.date > derniere)) derniere = j.date;
  }
  return derniere === null ? null : moyenneAvant(jours, derniere, true);
}
