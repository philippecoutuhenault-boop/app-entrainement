/**
 * Périodes du calendrier : semaines du lundi au dimanche, grille du mois, jour
 * d'une activité à Toronto. Pur, sans accès à la base.
 */
import { ajouterJours, ajouterMois, dateLocale, debutMois, debutSemaine, estDateValide } from "@/lib/dates";

export const VUES = ["semaine", "mois", "jour"] as const;
export type Vue = (typeof VUES)[number];

export const estVue = (v: unknown): v is Vue => typeof v === "string" && (VUES as readonly string[]).includes(v);

/** Les 7 jours (lundi → dimanche) de la semaine qui contient cette date. */
export function joursSemaine(date: string): string[] {
  const lundi = debutSemaine(date);
  return Array.from({ length: 7 }, (_, i) => ajouterJours(lundi, i));
}

/** Lundis des semaines complètes qui couvrent le mois de cette date. */
export function semainesDuMois(date: string): string[] {
  const premier = debutMois(date);
  const dernier = ajouterJours(ajouterMois(premier, 1), -1);
  const lundis: string[] = [];
  for (let l = debutSemaine(premier); l <= dernier; l = ajouterJours(l, 7)) lundis.push(l);
  return lundis;
}

/** Premier et dernier jour (inclus) affichés par une vue. */
export function periodeVue(vue: Vue, date: string): { debut: string; fin: string } {
  switch (vue) {
    case "jour":
      return { debut: date, fin: date };
    case "semaine": {
      const lundi = debutSemaine(date);
      return { debut: lundi, fin: ajouterJours(lundi, 6) };
    }
    case "mois": {
      const lundis = semainesDuMois(date);
      return { debut: lundis[0]!, fin: ajouterJours(lundis[lundis.length - 1]!, 6) };
    }
  }
}

/** Date de la période précédente (sens = −1) ou suivante (sens = 1). */
export function naviguer(vue: Vue, date: string, sens: 1 | -1): string {
  switch (vue) {
    case "jour":
      return ajouterJours(date, sens);
    case "semaine":
      return ajouterJours(debutSemaine(date), 7 * sens);
    case "mois":
      return ajouterMois(debutMois(date), sens);
  }
}

/** Jour de calendrier (Toronto) d'une activité réalisée. */
export function jourActivite(debut: Date): string {
  return dateLocale(debut);
}

/**
 * Instants UTC qui encadrent une période de jours de Toronto, avec un jour de
 * marge de chaque côté (le classement exact se fait avec jourActivite).
 */
export function bornesUtc(debut: string, fin: string): { de: string; a: string } {
  return { de: `${ajouterJours(debut, -1)}T00:00:00Z`, a: `${ajouterJours(fin, 2)}T00:00:00Z` };
}

/** Paramètres d'URL du calendrier, avec valeurs par défaut sûres. */
export function lireParametresCalendrier(
  params: { vue?: string | string[]; date?: string | string[] },
  aujourdhui: string,
): { vue: Vue; date: string } {
  const vue = typeof params.vue === "string" && estVue(params.vue) ? params.vue : "semaine";
  const date = typeof params.date === "string" && estDateValide(params.date) ? params.date : aujourdhui;
  return { vue, date };
}

const NOMS_JOURS = ["lun.", "mar.", "mer.", "jeu.", "ven.", "sam.", "dim."] as const;
const NOMS_MOIS = [
  "janvier", "février", "mars", "avril", "mai", "juin",
  "juillet", "août", "septembre", "octobre", "novembre", "décembre",
] as const;

/** « lun. » … « dim. » d'une date AAAA-MM-JJ. */
export function nomJour(date: string): string {
  const [a, m, j] = date.split("-").map(Number) as [number, number, number];
  return NOMS_JOURS[(new Date(Date.UTC(a, m - 1, j)).getUTCDay() + 6) % 7]!;
}

/** « décembre 2026 ». */
export function nomMois(date: string): string {
  return `${NOMS_MOIS[Number(date.slice(5, 7)) - 1]} ${date.slice(0, 4)}`;
}
