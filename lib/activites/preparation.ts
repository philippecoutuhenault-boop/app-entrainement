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

const entier = (v: number | null) => (v === null ? null : Math.round(v));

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
      duree_s: Math.round(r.dureeS),
      duree_ecoulee_s: Math.round(r.dureeEcouleeS),
      distance_m: r.distanceM,
      denivele_pos_m: r.deniveleM,
      fc_moy: entier(r.fcMoy),
      fc_max: entier(r.fcMax),
      puissance_moy: entier(r.puissanceMoy),
      puissance_norm: entier(r.puissanceNorm),
      temps_par_zone: calculerTempsParZone(analyse, options.zonesFc),
      fichier_fit: options.cheminFichier,
    },
    flux: encoderFlux(analyse.flux),
  };
}
