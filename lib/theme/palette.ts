/**
 * Couleurs partagées de l'app (docs/SPEC.md, « Affichage et couleurs ») :
 * zones, sports et types de séance. Pur, sans accès à la base.
 *
 * Les valeurs vivent aussi dans app/globals.css (variables --zone-*, --sport-*,
 * --type-competition) : un test vérifie que les deux restent identiques. Les
 * composants n'écrivent jamais de couleur en dur, ils passent par var(--…).
 *
 * Lisibilité (WCAG) : chaque couleur claire a un contraste d'au moins 3:1 sur
 * le blanc, chaque couleur sombre d'au moins 3:1 sur les fonds sombres (#0a0a0a,
 * #171717, #262626). Le texte reste en couleur de premier plan (4,5:1).
 */
import type { SportActivite } from "@/lib/fit/sport";
import type { NumeroZone } from "@/lib/metrics/zones";

export interface Teinte {
  clair: string;
  sombre: string;
}

/** Z1 gris, Z2 bleu, Z3 vert, Z4 orange, Z5 rouge. */
export const COULEURS_ZONES: Record<NumeroZone, Teinte> = {
  1: { clair: "#7d848b", sombre: "#9aa1a8" },
  2: { clair: "#2f74d0", sombre: "#5a9cf0" },
  3: { clair: "#2e8540", sombre: "#4cb563" },
  4: { clair: "#c75a0a", sombre: "#f08a3c" },
  5: { clair: "#d1293d", sombre: "#f0596b" },
};

/** Groupes de couleur des sports (vélo route et home-trainer partagent la même). */
export const GROUPES_COULEUR_SPORT = ["course", "trail", "velo", "natation", "musculation", "autre"] as const;
export type GroupeCouleurSport = (typeof GROUPES_COULEUR_SPORT)[number];

export const LIBELLES_GROUPE_SPORT: Record<GroupeCouleurSport, string> = {
  course: "Course",
  trail: "Trail",
  velo: "Vélo (route et home-trainer)",
  natation: "Natation",
  musculation: "Musculation",
  autre: "Randonnée et autre",
};

/** Course violet, trail brun, vélo jaune moutarde, natation turquoise, musculation rose, randonnée et autre gris foncé. */
export const COULEURS_SPORTS: Record<GroupeCouleurSport, Teinte> = {
  course: { clair: "#7c4dce", sombre: "#a585f0" },
  trail: { clair: "#8a5a2b", sombre: "#c4915f" },
  velo: { clair: "#9a7400", sombre: "#d9b23a" },
  natation: { clair: "#0e8580", sombre: "#2fc2bb" },
  musculation: { clair: "#c93a78", sombre: "#ef7aaa" },
  autre: { clair: "#4b5563", sombre: "#8c96a3" },
};

/** Pastille « Course (compétition) » : noire en mode clair, presque blanche en mode sombre (lisible). */
export const COULEUR_COMPETITION: Teinte = { clair: "#171717", sombre: "#f5f5f5" };

/** Fonds sur lesquels les couleurs doivent rester lisibles. */
export const FONDS = { clair: ["#ffffff"], sombre: ["#0a0a0a", "#171717", "#262626"] } as const;

export function groupeCouleur(sport: SportActivite): GroupeCouleurSport {
  switch (sport) {
    case "course":
    case "trail":
    case "natation":
    case "musculation":
      return sport;
    case "velo_route":
    case "home_trainer":
      return "velo";
    default:
      return "autre";
  }
}

/** Variable CSS de la couleur d'un sport, ex. « var(--sport-velo) ». */
export function varSport(sport: SportActivite): string {
  return `var(--sport-${groupeCouleur(sport)})`;
}

/** Variable CSS de la couleur d'une zone, ex. « var(--zone-4) ». */
export function varZone(n: NumeroZone): string {
  return `var(--zone-${n})`;
}

/* ---------- Types de séance ---------- */

export const TYPES_SEANCE = [
  "recuperation",
  "endurance",
  "sortie_longue",
  "tempo",
  "seuil",
  "intervalles",
  "vo2max",
  "competition",
  "technique",
  "musculation",
] as const;
export type TypeSeance = (typeof TYPES_SEANCE)[number];

export const LIBELLES_TYPE: Record<TypeSeance, string> = {
  recuperation: "Récupération",
  endurance: "Endurance",
  sortie_longue: "Sortie longue",
  tempo: "Tempo",
  seuil: "Seuil",
  intervalles: "Intervalles",
  vo2max: "VO2max",
  competition: "Course",
  technique: "Technique",
  musculation: "Musculation",
};

export type StylePastille =
  | { forme: "zone"; zone: NumeroZone }
  | { forme: "competition" }
  | { forme: "contour" };

/** Pastille d'un type : couleur de zone, noire avec étoile (compétition) ou contour neutre. */
export const PASTILLES_TYPE: Record<TypeSeance, StylePastille> = {
  recuperation: { forme: "zone", zone: 1 },
  endurance: { forme: "zone", zone: 2 },
  sortie_longue: { forme: "zone", zone: 2 },
  tempo: { forme: "zone", zone: 3 },
  seuil: { forme: "zone", zone: 4 },
  intervalles: { forme: "zone", zone: 5 },
  vo2max: { forme: "zone", zone: 5 },
  competition: { forme: "competition" },
  technique: { forme: "contour" },
  musculation: { forme: "contour" },
};

export const estTypeSeance = (v: unknown): v is TypeSeance =>
  typeof v === "string" && (TYPES_SEANCE as readonly string[]).includes(v);

/* ---------- Contraste (WCAG 2.x) ---------- */

export const estHex = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);

function luminance(hex: string): number {
  const canal = (i: number) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * canal(1) + 0.7152 * canal(3) + 0.0722 * canal(5);
}

/** Rapport de contraste entre deux couleurs #rrggbb (1 à 21). */
export function contraste(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p) as [number, number];
  return (x + 0.05) / (y + 0.05);
}

/** Contraste minimal d'une couleur sur les fonds d'un mode. */
export function contrasteMinimal(couleur: string, mode: keyof typeof FONDS): number {
  return Math.min(...FONDS[mode].map((f) => contraste(couleur, f)));
}

/** Seuil des barres et des pastilles. */
export const CONTRASTE_GRAPHIQUE = 3;
