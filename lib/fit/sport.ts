/**
 * Sport et sous-sport d'un fichier .FIT ou d'un type d'activité Garmin
 * (typeKey) → sport de l'app (colonne activities.sport). Un sport inconnu
 * devient « autre » : il ne bloque jamais l'enregistrement.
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

/** Précision gardée (colonne activities.sous_sport) : natation, course sur tapis, activité virtuelle. */
export const SOUS_SPORTS = ["piscine", "eau_libre", "tapis", "virtuel"] as const;
export type SousSport = (typeof SOUS_SPORTS)[number];

export interface SportLu {
  sport: SportActivite;
  sousSport: SousSport | null;
}

const lu = (sport: SportActivite, sousSport: SousSport | null = null): SportLu => ({ sport, sousSport });

/** sport / subSport du SDK (texte, ex. « cycling » / « virtualActivity »). */
export function sportDepuisFit(sport?: string, sousSport?: string): SportLu {
  switch (sport) {
    case "running":
      if (sousSport === "trail") return lu("trail");
      if (sousSport === "treadmill" || sousSport === "indoorRunning") return lu("course", "tapis");
      if (sousSport === "virtualActivity") return lu("course", "virtuel");
      return lu("course");
    case "cycling":
      if (sousSport === "virtualActivity") return lu("home_trainer", "virtuel");
      if (sousSport === "indoorCycling" || sousSport === "spin") return lu("home_trainer");
      return lu("velo_route");
    case "fitnessEquipment":
      if (sousSport === "treadmill") return lu("course", "tapis");
      if (sousSport === "indoorCycling") return lu("home_trainer");
      if (sousSport === "strengthTraining") return lu("musculation");
      return lu("autre");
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
    case "mountaineering":
      return lu("randonnee");
    default:
      return lu("autre");
  }
}

/** Nom d'origine d'un sport .FIT (ex. « running/virtualActivity »), ou null. */
export function origineFit(sport?: string, sousSport?: string): string | null {
  if (!sport) return null;
  return sousSport && sousSport !== "generic" ? `${sport}/${sousSport}` : sport;
}

/** Types d'activité Garmin (activityType.typeKey) reconnus. */
const TYPES_GARMIN: Record<string, SportLu> = {
  running: lu("course"),
  street_running: lu("course"),
  track_running: lu("course"),
  ultra_run: lu("course"),
  treadmill_running: lu("course", "tapis"),
  indoor_running: lu("course", "tapis"),
  virtual_run: lu("course", "virtuel"),
  trail_running: lu("trail"),
  cycling: lu("velo_route"),
  road_biking: lu("velo_route"),
  mountain_biking: lu("velo_route"),
  gravel_cycling: lu("velo_route"),
  cyclocross: lu("velo_route"),
  track_cycling: lu("velo_route"),
  recumbent_cycling: lu("velo_route"),
  indoor_cycling: lu("home_trainer"),
  virtual_ride: lu("home_trainer", "virtuel"),
  swimming: lu("natation"),
  lap_swimming: lu("natation", "piscine"),
  open_water_swimming: lu("natation", "eau_libre"),
  strength_training: lu("musculation"),
  hiking: lu("randonnee"),
  mountaineering: lu("randonnee"),
};

/** Type d'activité Garmin (ex. « virtual_ride ») → sport de l'app; null si non reconnu. */
export function sportDepuisGarmin(typeKey?: string | null): SportLu | null {
  if (!typeKey || !Object.hasOwn(TYPES_GARMIN, typeKey)) return null;
  return TYPES_GARMIN[typeKey] ?? null;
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
  tapis: "tapis",
  virtuel: "virtuel",
};

export function libelleSport(sport: SportActivite, sousSport: SousSport | null): string {
  const base = LIBELLES_SPORT[sport];
  if (!sousSport) return base;
  const precision = LIBELLES_SOUS_SPORT[sousSport];
  // « Vélo (home-trainer) » + virtuel → « Vélo (home-trainer, virtuel) »
  return base.endsWith(")") ? `${base.slice(0, -1)}, ${precision})` : `${base} (${precision})`;
}
