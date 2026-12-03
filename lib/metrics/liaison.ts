/**
 * Liaison automatique d'une activité réalisée à sa séance prévue (étape 2b).
 * Pur, sans accès à la base.
 *
 * Règles :
 * - même jour (jour de début de l'activité à Toronto = date de la séance);
 * - même famille de sport : course, trail et tapis (sous-sport de course)
 *   ensemble; vélo route et home-trainer ensemble; natation; musculation;
 *   randonnée et autre ensemble;
 * - plusieurs candidates : la plus petite différence entre la durée prévue et
 *   la durée réalisée l'emporte (une séance sans durée prévue passe après);
 * - une séance reçoit au plus une activité, et une activité au plus une séance;
 * - seules les activités jamais liées ni déliées (liaison vide) et les séances
 *   sans activité sont candidates : les liens existants, et tout ce qui a été
 *   fait à la main, ne changent jamais.
 */
import { dateLocale } from "@/lib/dates";
import type { SportActivite } from "@/lib/fit/sport";

export const FAMILLES_SPORT = ["course", "velo", "natation", "musculation", "autre"] as const;
export type FamilleSport = (typeof FAMILLES_SPORT)[number];

export function familleSport(sport: SportActivite): FamilleSport {
  switch (sport) {
    case "course":
    case "trail":
      return "course";
    case "velo_route":
    case "home_trainer":
      return "velo";
    case "natation":
      return "natation";
    case "musculation":
      return "musculation";
    case "randonnee":
    case "autre":
      return "autre";
  }
}

export type Liaison = "auto" | "manuel";

export interface ActiviteALier {
  id: string;
  debut: Date;
  sport: SportActivite;
  dureeS: number;
  /** Séance déjà liée, ou null. */
  seanceId: string | null;
  /** null = jamais liée ni déliée. */
  liaison: Liaison | null;
}

export interface SeanceALier {
  id: string;
  /** AAAA-MM-JJ */
  date: string;
  ordre: number;
  sport: SportActivite;
  dureeS: number | null;
}

export interface LienPropose {
  activiteId: string;
  seanceId: string;
}

/** Vraie si l'automatique peut lier cette activité. */
export const activiteCandidate = (a: Pick<ActiviteALier, "seanceId" | "liaison">): boolean =>
  a.seanceId === null && a.liaison === null;

interface Paire {
  a: ActiviteALier;
  s: SeanceALier;
  ecart: number;
}

/** Liens à créer. Les séances déjà occupées sont celles que vise une activité de la liste. */
export function lierAutomatiquement(
  activites: readonly ActiviteALier[],
  seances: readonly SeanceALier[],
): LienPropose[] {
  const occupees = new Set(activites.flatMap((a) => (a.seanceId ? [a.seanceId] : [])));
  const libres = seances.filter((s) => !occupees.has(s.id));
  const candidates = activites.filter(activiteCandidate);

  const parCle = new Map<string, SeanceALier[]>();
  for (const s of libres) {
    const cle = `${s.date}|${familleSport(s.sport)}`;
    parCle.set(cle, [...(parCle.get(cle) ?? []), s]);
  }

  const paires: Paire[] = [];
  for (const a of candidates) {
    const cle = `${dateLocale(a.debut)}|${familleSport(a.sport)}`;
    for (const s of parCle.get(cle) ?? []) {
      paires.push({ a, s, ecart: s.dureeS === null ? Number.POSITIVE_INFINITY : Math.abs(s.dureeS - a.dureeS) });
    }
  }

  // Infini − infini donnerait NaN : deux séances sans durée sont à égalité.
  const comparerEcart = (x: number, y: number) => (x === y ? 0 : x < y ? -1 : 1);
  paires.sort(
    (x, y) =>
      comparerEcart(x.ecart, y.ecart) ||
      x.s.ordre - y.s.ordre ||
      x.a.debut.getTime() - y.a.debut.getTime() ||
      x.s.id.localeCompare(y.s.id) ||
      x.a.id.localeCompare(y.a.id),
  );

  const activitesPrises = new Set<string>();
  const seancesPrises = new Set<string>();
  const liens: LienPropose[] = [];
  for (const { a, s } of paires) {
    if (activitesPrises.has(a.id) || seancesPrises.has(s.id)) continue;
    activitesPrises.add(a.id);
    seancesPrises.add(s.id);
    liens.push({ activiteId: a.id, seanceId: s.id });
  }
  return liens;
}
