/**
 * Bloc « Forme, fatigue, fraîcheur » du tableau de bord : tuiles (valeur et
 * écart sur 7 jours), repère descriptif de fraîcheur et points du graphique.
 * Pur, sans accès à la base. Langage descriptif seulement.
 */
import { ajouterJours } from "@/lib/dates";
import type { FormeReelle, PointProjete } from "@/lib/metrics/charge/projection";

export type Mesure = "ctl" | "atl" | "tsb";

export const NOMS_MESURE: Record<Mesure, string> = {
  ctl: "Forme",
  atl: "Fatigue",
  tsb: "Fraîcheur",
};

export const SIGLES_MESURE: Record<Mesure, string> = { ctl: "CTL", atl: "ATL", tsb: "TSB" };

/** Explication en 2 phrases simples (icône « i »). */
export const EXPLICATIONS_MESURE: Record<Mesure, string> = {
  ctl: "Moyenne de ta charge quotidienne sur environ 6 semaines (constante de 42 jours). Elle monte lentement avec un entraînement régulier et baisse lentement quand la charge diminue.",
  atl: "Moyenne de ta charge quotidienne sur environ une semaine (constante de 7 jours). Elle réagit vite aux grosses séances comme aux jours de repos.",
  tsb: "Forme moins fatigue, calculées la veille. Elle est négative quand la charge récente dépasse ta charge de fond, et positive après quelques jours plus légers.",
};

export type Sens = "hausse" | "baisse" | "stable";

export interface Ecart {
  /** Valeur d'aujourd'hui moins celle d'il y a 7 jours (1 décimale). */
  valeur: number;
  sens: Sens;
  /** Date de comparaison (AAAA-MM-JJ). */
  depuis: string;
}

const r1 = (x: number) => Math.round(x * 10) / 10;

/**
 * Écart d'une mesure entre une date et 7 jours plus tôt. null si l'une des
 * deux valeurs manque. Un écart qui s'arrondit à 0,0 est « stable ».
 */
export function ecartSurSeptJours(serie: readonly FormeReelle[], date: string, mesure: Mesure): Ecart | null {
  const depuis = ajouterJours(date, -7);
  const actuelle = serie.find((l) => l.date === date);
  const avant = serie.find((l) => l.date === depuis);
  if (!actuelle || !avant) return null;
  const valeur = r1(actuelle[mesure] - avant[mesure]);
  return { valeur: valeur === 0 ? 0 : valeur, sens: valeur > 0 ? "hausse" : valeur < 0 ? "baisse" : "stable", depuis };
}

export type RepereFraicheur = "frais" | "neutre" | "en charge" | "très chargé";

/**
 * Repère descriptif de la fraîcheur (TSB), sur la valeur affichée (arrondie à
 * l'unité) : > +5 « frais », de −10 à +5 « neutre », de −30 à −10 (exclu)
 * « en charge », < −30 « très chargé ».
 */
export function repereFraicheur(tsb: number): RepereFraicheur {
  const v = Math.round(tsb);
  if (v > 5) return "frais";
  if (v >= -10) return "neutre";
  if (v >= -30) return "en charge";
  return "très chargé";
}

export interface Tuile {
  mesure: Mesure;
  valeur: number;
  ecart: Ecart | null;
}

export interface Tuiles {
  /** Date de la dernière valeur réelle (AAAA-MM-JJ). */
  date: string;
  /** Vraie si cette date n'est pas aujourd'hui. */
  ancienne: boolean;
  tuiles: Tuile[];
  repere: RepereFraicheur;
}

/** Tuiles à la dernière valeur réelle (aujourd'hui, ou la date affichée sinon). null sans données. */
export function tuilesForme(serie: readonly FormeReelle[], aujourdhui: string): Tuiles | null {
  const passees = serie.filter((l) => l.date <= aujourdhui);
  const derniere = passees.reduce<FormeReelle | null>((m, l) => (!m || l.date > m.date ? l : m), null);
  if (!derniere) return null;
  return {
    date: derniere.date,
    ancienne: derniere.date !== aujourdhui,
    tuiles: (["ctl", "atl", "tsb"] as const).map((mesure) => ({
      mesure,
      valeur: derniere[mesure],
      ecart: ecartSurSeptJours(passees, derniere.date, mesure),
    })),
    repere: repereFraicheur(derniere.tsb),
  };
}

/** Point du graphique : valeurs réelles et projetées (en pointillé), séparées. */
export interface PointGraphique {
  date: string;
  ctl?: number;
  atl?: number;
  tsb?: number;
  ctlP?: number;
  atlP?: number;
  tsbP?: number;
}

export const JOURS_GRAPHIQUE = 90;

/**
 * Points du graphique : les 90 derniers jours réels (jusqu'à aujourd'hui) puis
 * la projection. La courbe projetée part du dernier point réel qui précède la
 * projection, pour que les deux tracés se rejoignent.
 */
export function pointsGraphique(
  serie: readonly FormeReelle[],
  projection: readonly PointProjete[],
  aujourdhui: string,
  jours: number = JOURS_GRAPHIQUE,
): PointGraphique[] {
  const debut = ajouterJours(aujourdhui, -(jours - 1));
  const premierProjete = projection[0]?.date ?? null;
  const parDate = new Map<string, PointGraphique>();
  const point = (date: string) => {
    let p = parDate.get(date);
    if (!p) {
      p = { date };
      parDate.set(date, p);
    }
    return p;
  };
  const r = (x: number) => Math.round(x * 10) / 10;

  for (const l of serie) {
    if (l.date < debut || l.date > aujourdhui) continue;
    // Le jour recalculé par la projection (aujourd'hui) garde sa valeur réelle en trait plein.
    Object.assign(point(l.date), { ctl: r(l.ctl), atl: r(l.atl), tsb: r(l.tsb) });
  }
  if (premierProjete) {
    const ancrage = serie.find((l) => l.date === ajouterJours(premierProjete, -1));
    if (ancrage && ancrage.date >= debut) Object.assign(point(ancrage.date), { ctlP: r(ancrage.ctl), atlP: r(ancrage.atl), tsbP: r(ancrage.tsb) });
  }
  for (const p of projection) {
    if (p.date < debut) continue;
    Object.assign(point(p.date), { ctlP: r(p.ctl), atlP: r(p.atl), tsbP: r(p.tsb) });
  }
  return [...parDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}
