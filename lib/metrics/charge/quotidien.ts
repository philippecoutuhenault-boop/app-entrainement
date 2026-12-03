/**
 * Lignes de la table daily_metrics, reconstruites entièrement à partir des
 * charges des activités. Pur, sans accès à la base.
 *
 * Une ligne par jour (du premier jour avec une activité jusqu'à la date de fin)
 * et par sport présent, plus « total ». Une charge inconnue compte 0 dans les
 * calculs et est comptée dans nb_inconnues.
 */
import { ajouterJours, joursEntre } from "@/lib/dates";
import type { SportActivite } from "@/lib/fit/sport";
import { acwr, contrainteAu, monotonieAu } from "@/lib/metrics/charge/acwr";
import { serieForme } from "@/lib/metrics/charge/forme";

export const SPORTS_METRIQUES = ["course", "trail", "randonnee", "velo", "natation", "musculation", "autre", "total"] as const;
export type SportMetrique = (typeof SPORTS_METRIQUES)[number];

/** Vélo route et home-trainer ensemble; les autres sports tels quels. */
export function sportMetrique(sport: SportActivite): Exclude<SportMetrique, "total"> {
  return sport === "velo_route" || sport === "home_trainer" ? "velo" : sport;
}

export interface ChargeJour {
  /** Jour de l'activité à Toronto (AAAA-MM-JJ). */
  jour: string;
  sport: SportActivite;
  /** null = inconnue. */
  charge: number | null;
}

/** Ligne de daily_metrics (noms de colonnes de la table). */
export interface LigneMetrique {
  date: string;
  sport: SportMetrique;
  charge: number;
  nb_inconnues: number;
  ctl: number;
  atl: number;
  tsb: number;
  acwr: number | null;
  monotonie: number | null;
  contrainte: number | null;
}

const r1 = (x: number) => Math.round(x * 10) / 10;
const r2 = (x: number) => Math.round(x * 100) / 100;
const r2n = (x: number | null) => (x === null ? null : r2(x));

export function construireDailyMetrics(activites: readonly ChargeJour[], fin: string): LigneMetrique[] {
  if (activites.length === 0) return [];
  const debut = activites.reduce((m, a) => (a.jour < m ? a.jour : m), activites[0]!.jour);
  if (debut > fin) return [];
  const nbJours = joursEntre(debut, fin) + 1;

  const series = new Map<SportMetrique, { charges: number[]; inconnues: number[] }>();
  const serie = (s: SportMetrique) => {
    let x = series.get(s);
    if (!x) {
      x = { charges: new Array<number>(nbJours).fill(0), inconnues: new Array<number>(nbJours).fill(0) };
      series.set(s, x);
    }
    return x;
  };
  serie("total");
  for (const a of activites) {
    const i = joursEntre(debut, a.jour);
    if (i < 0 || i >= nbJours) continue;
    for (const s of [sportMetrique(a.sport), "total"] as const) {
      const x = serie(s);
      if (a.charge === null) x.inconnues[i]! += 1;
      else x.charges[i]! += a.charge;
    }
  }

  const lignes: LigneMetrique[] = [];
  for (const sport of SPORTS_METRIQUES) {
    const x = series.get(sport);
    if (!x) continue;
    const forme = serieForme(x.charges);
    for (let i = 0; i < nbJours; i++) {
      const f = forme[i]!;
      lignes.push({
        date: ajouterJours(debut, i),
        sport,
        charge: r1(x.charges[i]!),
        nb_inconnues: x.inconnues[i]!,
        ctl: r2(f.ctl),
        atl: r2(f.atl),
        tsb: r2(f.tsb),
        acwr: r2n(acwr(x.charges, i)),
        monotonie: r2n(monotonieAu(x.charges, i)),
        contrainte: r1n(contrainteAu(x.charges, i)),
      });
    }
  }
  return lignes;
}

function r1n(x: number | null) {
  return x === null ? null : r1(x);
}
