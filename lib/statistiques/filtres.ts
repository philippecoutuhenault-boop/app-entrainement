/** Filtres de la page Statistiques (paramètres d'URL). Pur. */
import { ajouterJours, ajouterMois, debutSemaine } from "@/lib/dates";
import { SPORTS_ACTIVITE, type SportActivite } from "@/lib/fit/sport";
import { GRANULARITES, type Granularite } from "@/lib/metrics/statistiques";

/** Nombre de semaines de l'histogramme et de la vue par semaine; de mois pour la vue par mois. */
export const NB_SEMAINES = 12;
export const NB_MOIS = 12;

export const LIBELLES_GRANULARITE: Record<Granularite, string> = {
  semaine: "Semaine",
  mois: "Mois",
  annee: "Année",
};

export interface Filtres {
  granularite: Granularite;
  /** null = tous les sports. */
  sport: SportActivite | null;
}

const premier = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export function lireFiltres(params: Record<string, string | string[] | undefined>): Filtres {
  const g = premier(params.vue);
  const s = premier(params.sport);
  return {
    granularite: GRANULARITES.find((x) => x === g) ?? "semaine",
    sport: SPORTS_ACTIVITE.find((x) => x === s) ?? null,
  };
}

/** Lien qui change un filtre en gardant l'autre. */
export function hrefFiltres(f: Filtres): string {
  const p = new URLSearchParams();
  if (f.granularite !== "semaine") p.set("vue", f.granularite);
  if (f.sport) p.set("sport", f.sport);
  const q = p.toString();
  return q ? `/statistiques?${q}` : "/statistiques";
}

/** Premier jour des 12 dernières semaines (lundi), en comptant la semaine en cours. */
export const debutDouzeSemaines = (aujourdhui: string) =>
  ajouterJours(debutSemaine(aujourdhui), -7 * (NB_SEMAINES - 1));

/** Premier jour de la vue : 12 semaines, 12 mois, ou null (toutes les années). */
export function debutVue(granularite: Granularite, aujourdhui: string): string | null {
  if (granularite === "semaine") return debutDouzeSemaines(aujourdhui);
  if (granularite === "mois") return ajouterMois(aujourdhui, -(NB_MOIS - 1));
  return null;
}
