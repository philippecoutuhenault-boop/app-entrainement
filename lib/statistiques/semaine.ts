/** Totaux de la semaine en cours, par sport (tableau de bord). Pur. */
import { ajouterJours, debutSemaine } from "@/lib/dates";
import { SPORTS_ACTIVITE, type SportActivite } from "@/lib/fit/sport";
import { agreger, totauxVides, type ActiviteStat, type Totaux } from "@/lib/metrics/statistiques";

export interface SemaineEnCours {
  /** Lundi et dimanche. */
  debut: string;
  fin: string;
  /** Sports pratiqués cette semaine, dans l'ordre de SPORTS_ACTIVITE. */
  parSport: { sport: SportActivite; totaux: Totaux }[];
  total: Totaux;
}

export function semaineEnCours(activites: readonly ActiviteStat[], aujourdhui: string): SemaineEnCours {
  const debut = debutSemaine(aujourdhui);
  const [ligne] = agreger(activites, "semaine", { debut, fin: ajouterJours(debut, 6) });
  return {
    debut,
    fin: ajouterJours(debut, 6),
    parSport: SPORTS_ACTIVITE.flatMap((sport) => {
      const totaux = ligne?.parSport[sport];
      return totaux ? [{ sport, totaux }] : [];
    }),
    total: ligne?.total ?? totauxVides(),
  };
}
