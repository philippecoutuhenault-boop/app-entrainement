/**
 * Charge d'une activité réalisée : choix de la méthode et calcul. Pur, sans
 * accès à la base (seuils, FC au repos et flux fournis par l'appelant).
 *
 * Ordre de priorité (docs/SPEC.md) : puissance > allure > FC > session-RPE.
 * - Vélo (route, home-trainer) : puissance, sinon FC.
 * - Course (route, piste, tapis, virtuel) : allure, sinon FC.
 * - Natation : CSS, sinon FC.
 * - Trail, randonnée, musculation, autre : FC.
 * Puis session-RPE; sinon la charge est « inconnue » : null, jamais 0.
 *
 * Seuils : ceux du sport en vigueur à la date de l'activité. Pour la FC, si le
 * sport n'a pas de FC max ni de LT2 (natation, musculation, autre), ceux de la
 * course en vigueur à la même date.
 * Sans flux, le résumé sert de repli (NP du .FIT, vitesse moyenne, FC moyenne
 * constante) : source « resume ».
 */
import type { SousSport, SportActivite } from "@/lib/fit/sport";
import { rTss, vitesseNormaliseeKmh } from "@/lib/metrics/charge/allure";
import { hrTss, hrTssConstant, parametresFcValides, trimp, type ParametresFc } from "@/lib/metrics/charge/fc";
import { sTss } from "@/lib/metrics/charge/natation";
import { puissanceNormalisee, tssPuissance } from "@/lib/metrics/charge/puissance";
import { estRpeValide, K_SESSION_RPE, sessionRpe } from "@/lib/metrics/charge/rpe";
import type { ValeursSeuil } from "@/lib/metrics/zones";

export const METHODES_CHARGE = ["puissance", "allure", "fc", "natation", "rpe", "inconnue"] as const;
export type MethodeCharge = (typeof METHODES_CHARGE)[number];

export const SOURCES_CHARGE = ["flux", "resume"] as const;
export type SourceCharge = (typeof SOURCES_CHARGE)[number];

export const LIBELLES_METHODE: Record<MethodeCharge, string> = {
  puissance: "Puissance (TSS)",
  allure: "Allure (rTSS)",
  fc: "FC (hrTSS)",
  natation: "Natation (sTSS)",
  rpe: "Session-RPE",
  inconnue: "Inconnue : ni FC ni RPE",
};

/** Flux seconde par seconde (colonnes alignées sur temps). */
export interface FluxCharge {
  temps: number[];
  fc: (number | null)[] | null;
  /** m/s */
  vitesse: (number | null)[] | null;
  /** W */
  puissance: (number | null)[] | null;
}

export interface EntreeCharge {
  sport: SportActivite;
  sousSport: SousSport | null;
  /** Durée chrono (s), pauses exclues. */
  dureeS: number;
  distanceM: number | null;
  fcMoy: number | null;
  puissanceNorm: number | null;
  flux: FluxCharge | null;
  /** Seuil du sport en vigueur à la date (null si aucun). */
  seuil: ValeursSeuil | null;
  /** Seuil de course en vigueur à la date (FC des sports sans FC propre). */
  seuilCourse: ValeursSeuil | null;
  fcRepos: number | null;
  rpe?: number | null;
  k?: number;
}

export interface ResultatCharge {
  /** Unité TSS, 1 décimale; null = inconnue. */
  charge: number | null;
  methode: MethodeCharge;
  source: SourceCharge | null;
}

const arrondi1 = (x: number) => Math.round(x * 10) / 10;
const resultat = (charge: number, methode: MethodeCharge, source: SourceCharge | null): ResultatCharge => ({
  charge: arrondi1(charge),
  methode,
  source,
});

const aDesValeurs = (v: readonly (number | null)[] | null | undefined): v is (number | null)[] =>
  !!v && v.some((x) => x !== null && x > 0);

/** Seuils FC utilisés : ceux du sport, sinon ceux de la course. */
export function parametresFc(
  seuil: ValeursSeuil | null,
  seuilCourse: ValeursSeuil | null,
  fcRepos: number | null,
): ParametresFc | null {
  const source = seuil?.fcMax && seuil.lt2Fc ? seuil : seuilCourse;
  const p = { fcRepos: fcRepos ?? undefined, fcMax: source?.fcMax ?? undefined, lt2Fc: source?.lt2Fc ?? undefined };
  return parametresFcValides(p) ? p : null;
}

const estVelo = (s: SportActivite) => s === "velo_route" || s === "home_trainer";

function parPuissance(e: EntreeCharge): ResultatCharge | null {
  const ftp = e.seuil?.ftpW;
  if (!ftp || e.dureeS <= 0) return null;
  if (e.flux && aDesValeurs(e.flux.puissance)) {
    const np = puissanceNormalisee(e.flux.temps, e.flux.puissance);
    if (np && np > 0) return resultat(tssPuissance(e.dureeS, np, ftp), "puissance", "flux");
  }
  if (e.puissanceNorm && e.puissanceNorm > 0) {
    return resultat(tssPuissance(e.dureeS, e.puissanceNorm, ftp), "puissance", "resume");
  }
  return null;
}

function parAllure(e: EntreeCharge): ResultatCharge | null {
  const lt2 = e.seuil?.lt2Kmh;
  if (!lt2 || e.dureeS <= 0) return null;
  if (e.flux && aDesValeurs(e.flux.vitesse)) {
    const v = vitesseNormaliseeKmh(e.flux.temps, e.flux.vitesse);
    if (v && v > 0) return resultat(rTss(e.dureeS, v, lt2), "allure", "flux");
  }
  if (e.distanceM && e.distanceM > 0) {
    return resultat(rTss(e.dureeS, (e.distanceM / e.dureeS) * 3.6, lt2), "allure", "resume");
  }
  return null;
}

function parNatation(e: EntreeCharge): ResultatCharge | null {
  const css = e.seuil?.cssS100m;
  if (!css || e.dureeS <= 0 || !e.distanceM || e.distanceM <= 0) return null;
  return resultat(sTss(e.dureeS, e.distanceM / e.dureeS, css), "natation", "resume");
}

function parFc(e: EntreeCharge): ResultatCharge | null {
  const p = parametresFc(e.seuil, e.seuilCourse, e.fcRepos);
  if (!p || e.dureeS <= 0) return null;
  if (e.flux && aDesValeurs(e.flux.fc)) {
    return resultat(hrTss(trimp(e.flux.temps, e.flux.fc, p.fcRepos, p.fcMax), p), "fc", "flux");
  }
  if (e.fcMoy && e.fcMoy > 0) return resultat(hrTssConstant(e.dureeS, e.fcMoy, p), "fc", "resume");
  return null;
}

function parRpe(e: EntreeCharge): ResultatCharge | null {
  if (!estRpeValide(e.rpe) || e.dureeS <= 0) return null;
  return resultat(sessionRpe(e.dureeS / 60, e.rpe, e.k ?? K_SESSION_RPE), "rpe", null);
}

/** Méthodes essayées, dans l'ordre, pour un sport. */
export function ordreMethodes(sport: SportActivite): ((e: EntreeCharge) => ResultatCharge | null)[] {
  if (estVelo(sport)) return [parPuissance, parFc, parRpe];
  if (sport === "course") return [parAllure, parFc, parRpe];
  if (sport === "natation") return [parNatation, parFc, parRpe];
  return [parFc, parRpe];
}

export function calculerChargeActivite(e: EntreeCharge): ResultatCharge {
  for (const methode of ordreMethodes(e.sport)) {
    const r = methode(e);
    if (r) return r;
  }
  return { charge: null, methode: "inconnue", source: null };
}
