/**
 * Préparation d'un .FIT pour la fonction SQL importer_activite. Pur, sans
 * accès à la base : les zones FC en vigueur sont fournies par l'appelant.
 */
import { intervallesChrono } from "@/lib/fit/chrono";
import { decoderFit } from "@/lib/fit/decodage";
import { encoderFlux, fluxDepuisRecords, type Flux, type FluxEncode } from "@/lib/fit/flux";
import { resumeDepuisFit, type ResumeActivite } from "@/lib/fit/resume";
import { tempsEnZones, type Intervalle, type TempsParZone } from "@/lib/metrics/temps-en-zones";
import type { Zone } from "@/lib/metrics/zones";

export interface AnalyseFit {
  resume: ResumeActivite;
  flux: Flux;
  /** Intervalles où le chrono tourne, s depuis le début */
  actifs: Intervalle[];
}

/** Décode le fichier et en tire résumé, flux et intervalles du chrono. Lève ErreurFit. */
export function analyserFit(octets: Uint8Array): AnalyseFit {
  const messages = decoderFit(octets);
  const resume = resumeDepuisFit(messages);
  return {
    resume,
    flux: fluxDepuisRecords(messages.records, resume.debut),
    actifs: intervallesChrono(messages.evenements, resume.debut, resume.dureeEcouleeS),
  };
}

export function calculerTempsParZone(analyse: AnalyseFit, zonesFc: readonly Zone[]): TempsParZone {
  const { flux, actifs, resume } = analyse;
  return tempsEnZones(
    flux.temps.map((t, i) => ({ t, fc: flux.fc[i] ?? null })),
    actifs,
    resume.dureeEcouleeS,
    zonesFc,
  );
}

/** Paramètre p_activite de importer_activite (noms de colonnes de activities). */
export interface ActiviteAImporter {
  /** « fit » : import manuel; « garmin » : synchro (id_externe = id d'activité Garmin). */
  source: "fit" | "garmin";
  id_externe: string;
  debut: string;
  sport: ResumeActivite["sport"];
  sous_sport: ResumeActivite["sousSport"];
  /** Nom d'origine du sport (Garmin ou .FIT), gardé tel quel. */
  sport_origine: string | null;
  duree_s: number;
  duree_ecoulee_s: number;
  distance_m: number | null;
  denivele_pos_m: number | null;
  fc_moy: number | null;
  fc_max: number | null;
  puissance_moy: number | null;
  puissance_norm: number | null;
  temps_par_zone: TempsParZone;
  fichier_fit: string;
}

/**
 * Valeur gardée seulement si elle respecte les contraintes de la table
 * activities; sinon null (« -- » comme dans Garmin Connect). Ex. : sans
 * ceinture cardio, Zwift écrit une FC moyenne de 0.
 */
const borne = (v: number | null, min: number, max: number): number | null =>
  v === null || !Number.isFinite(v) || v < min || v > max ? null : v;
const entierBorne = (v: number | null, min: number, max: number) =>
  borne(v === null ? null : Math.round(v), min, max);

/** Limites des colonnes de activities (contraintes check et types). */
export const LIMITES_ACTIVITE = {
  fc: [20, 250],
  puissance: [0, 32_767], // smallint
  distance: [0, 999_999_999], // numeric(10, 1)
  denivele: [0, 999_999], // numeric(7, 1)
} as const;

export function construireImport(
  analyse: AnalyseFit,
  options: {
    source?: ActiviteAImporter["source"];
    idExterne: string;
    cheminFichier: string;
    zonesFc: readonly Zone[];
  },
): { activite: ActiviteAImporter; flux: FluxEncode } {
  const r = analyse.resume;
  return {
    activite: {
      source: options.source ?? "fit",
      id_externe: options.idExterne,
      debut: r.debut.toISOString(),
      sport: r.sport,
      sous_sport: r.sousSport,
      sport_origine: r.sportOrigine,
      duree_s: Math.max(0, Math.round(r.dureeS)),
      duree_ecoulee_s: Math.max(0, Math.round(r.dureeEcouleeS)),
      distance_m: borne(r.distanceM, ...LIMITES_ACTIVITE.distance),
      denivele_pos_m: borne(r.deniveleM, ...LIMITES_ACTIVITE.denivele),
      fc_moy: entierBorne(r.fcMoy, ...LIMITES_ACTIVITE.fc),
      fc_max: entierBorne(r.fcMax, ...LIMITES_ACTIVITE.fc),
      puissance_moy: entierBorne(r.puissanceMoy, ...LIMITES_ACTIVITE.puissance),
      puissance_norm: entierBorne(r.puissanceNorm, ...LIMITES_ACTIVITE.puissance),
      temps_par_zone: calculerTempsParZone(analyse, options.zonesFc),
      fichier_fit: options.cheminFichier,
    },
    flux: encoderFlux(analyse.flux),
  };
}
