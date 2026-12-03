/**
 * Charge estimée d'une séance planifiée, avec les mêmes formules que les
 * séances réalisées et les seuils en vigueur à la date prévue. Pur, sans accès
 * à la base.
 *
 * - Séance structurée : somme des étapes (× répétitions). Chaque étape est
 *   comptée à intensité constante, égale au milieu de sa plage ou de sa zone
 *   cible : puissance → TSS (NP = puissance cible), allure → rTSS (sTSS en
 *   natation), FC → hrTSS à FC constante.
 * - Séance simple : la même règle sur la durée prévue (ou déduite de la
 *   distance et de la cible) et la cible de la séance.
 * - Une étape sans cible, sans seuil utile ou de durée inconnue n'est pas
 *   comptée : l'estimation est « partielle ». Aucune étape comptée : charge
 *   inconnue (null).
 */
import type { SportActivite } from "@/lib/fit/sport";
import { rTss } from "@/lib/metrics/charge/allure";
import { hrTssConstant } from "@/lib/metrics/charge/fc";
import { parametresFc } from "@/lib/metrics/charge/methode";
import { sTss } from "@/lib/metrics/charge/natation";
import { tssPuissance } from "@/lib/metrics/charge/puissance";
import { dureeDistanceEtape, milieuZone, vitesseCible } from "@/lib/metrics/seance-estimee";
import type { ValeursSeuil } from "@/lib/metrics/zones";
import type { ZonesParType } from "@/lib/seuils/types";
import { estBloc, type Cible, type Etape, type Structure } from "@/lib/seances/structure";

export interface SeanceACharger {
  sport: SportActivite;
  structure: Structure | null;
  dureeS: number | null;
  distanceM: number | null;
}

export interface ContexteSeance {
  /** Seuil du sport en vigueur à la date prévue. */
  seuil: ValeursSeuil | null;
  seuilCourse: ValeursSeuil | null;
  zones: ZonesParType | null;
  fcRepos: number | null;
}

export interface ChargeEstimee {
  /** Unité TSS, 1 décimale; null = inconnue. */
  charge: number | null;
  /** Vraie si au moins une étape n'a pas pu être comptée. */
  partielle: boolean;
}

/** Valeur cible (milieu de la plage ou de la zone), dans l'unité du type. */
export function valeurCible(cible: Cible, zones: ZonesParType | null): number | null {
  if (cible.mode === "plage") return (cible.min + cible.max) / 2;
  return milieuZone(zones?.[cible.type] ?? [], cible.zone);
}

/** Charge d'une durée à la cible donnée; null si impossible. */
export function chargeEtape(
  sport: SportActivite,
  dureeS: number,
  cible: Cible,
  ctx: ContexteSeance,
): number | null {
  const valeur = cible.type === "allure" ? vitesseCible(cible, ctx.zones) : valeurCible(cible, ctx.zones);
  if (valeur === null || valeur <= 0 || dureeS <= 0) return null;
  switch (cible.type) {
    case "puissance":
      return ctx.seuil?.ftpW ? tssPuissance(dureeS, valeur, ctx.seuil.ftpW) : null;
    case "allure":
      if (sport === "natation") {
        return ctx.seuil?.cssS100m ? sTss(dureeS, valeur / 3.6, ctx.seuil.cssS100m) : null;
      }
      return ctx.seuil?.lt2Kmh ? rTss(dureeS, valeur, ctx.seuil.lt2Kmh) : null;
    case "fc": {
      const p = parametresFc(ctx.seuil, ctx.seuilCourse, ctx.fcRepos);
      return p ? hrTssConstant(dureeS, valeur, p) : null;
    }
  }
}

export function chargeSeancePlanifiee(s: SeanceACharger, ctx: ContexteSeance): ChargeEstimee {
  let total = 0;
  let comptees = 0;
  let partielle = false;

  const compter = (dureeS: number | null, cible: Cible | null | undefined, fois: number) => {
    const c = dureeS !== null && cible ? chargeEtape(s.sport, dureeS, cible, ctx) : null;
    if (c === null) {
      partielle = true;
      return;
    }
    total += c * fois;
    comptees += 1;
  };

  const elements = s.structure?.elements ?? [];
  if (elements.length === 0) {
    const cible = s.structure?.cible ?? null;
    let dureeS = s.dureeS;
    if (dureeS === null && s.distanceM !== null && cible) {
      dureeS = dureeDistanceEtape({ mesure: { type: "distance", metres: s.distanceM }, cible }, ctx.zones).dureeS;
    }
    compter(dureeS, cible, 1);
  } else {
    const traiter = (e: Etape, fois: number) => compter(dureeDistanceEtape(e, ctx.zones).dureeS, e.cible, fois);
    for (const el of elements) {
      if (estBloc(el)) for (const e of el.etapes) traiter(e, el.repetitions);
      else traiter(el, 1);
    }
  }

  if (comptees === 0) return { charge: null, partielle: false };
  return { charge: Math.round(total * 10) / 10, partielle };
}
