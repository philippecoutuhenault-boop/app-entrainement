/**
 * Sport et sous-sport d'un fichier .FIT → sport de l'app (colonne activities.sport).
 * Pur, sans accès à la base.
 */
import type { Sport } from "@/lib/metrics/zones";

export const SPORTS_ACTIVITE = [
  "course",
  "trail",
  "randonnee",
  "velo_route",
  "home_trainer",
  "natation",
  "musculation",
  "autre",
] as const;
export type SportActivite = (typeof SPORTS_ACTIVITE)[number];

/** Précision gardée pour la natation (colonne activities.sous_sport). */
export type SousSport = "piscine" | "eau_libre";

export interface SportLu {
  sport: SportActivite;
  sousSport: SousSport | null;
}

const VELO_INTERIEUR = new Set(["indoorCycling", "virtualActivity", "spin"]);

/** sport / subSport du SDK (texte, ex. « cycling » / « virtualActivity »). */
export function sportDepuisFit(sport?: string, sousSport?: string): SportLu {
  switch (sport) {
    case "running":
      return { sport: sousSport === "trail" ? "trail" : "course", sousSport: null };
    case "cycling":
      return {
        sport: sousSport && VELO_INTERIEUR.has(sousSport) ? "home_trainer" : "velo_route",
        sousSport: null,
      };
    case "swimming":
      return {
        sport: "natation",
        sousSport:
          sousSport === "openWater" ? "eau_libre" : sousSport === "lapSwimming" ? "piscine" : null,
      };
    case "training":
      return {
        sport: sousSport === "strengthTraining" ? "musculation" : "autre",
        sousSport: null,
      };
    case "hiking":
      return { sport: "randonnee", sousSport: null };
    default:
      return { sport: "autre", sousSport: null };
  }
}

/** Sport des seuils (table thresholds) d'un sport d'activité; null = aucun seuil. */
export function sportDesSeuils(sport: SportActivite): Sport | null {
  switch (sport) {
    case "course":
    case "trail":
    case "randonnee":
    case "natation":
      return sport;
    case "velo_route":
    case "home_trainer":
      return "velo";
    default:
      return null;
  }
}

export const LIBELLES_SPORT: Record<SportActivite, string> = {
  course: "Course",
  trail: "Trail",
  randonnee: "Randonnée",
  velo_route: "Vélo (route)",
  home_trainer: "Vélo (home-trainer)",
  natation: "Natation",
  musculation: "Musculation",
  autre: "Autre",
};

export const LIBELLES_SOUS_SPORT: Record<SousSport, string> = {
  piscine: "piscine",
  eau_libre: "eau libre",
};

export function libelleSport(sport: SportActivite, sousSport: SousSport | null): string {
  const base = LIBELLES_SPORT[sport];
  return sousSport ? `${base} (${LIBELLES_SOUS_SPORT[sousSport]})` : base;
}
