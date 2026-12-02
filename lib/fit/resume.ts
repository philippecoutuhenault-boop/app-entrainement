/**
 * Résumé d'une activité à partir du message « session » du .FIT, comme Garmin
 * Connect : durée, distance et D+ sont lus, jamais recalculés. Pur.
 */
import { ErreurFit, type MessagesFit } from "@/lib/fit/decodage";
import { origineFit, sportDepuisFit, type SousSport, type SportActivite } from "@/lib/fit/sport";

export interface ResumeActivite {
  debut: Date;
  sport: SportActivite;
  sousSport: SousSport | null;
  /** Nom d'origine du sport (ex. « virtual_ride » ou « running/treadmill »), gardé tel quel. */
  sportOrigine: string | null;
  /** total_timer_time (chrono en marche), s */
  dureeS: number;
  /** total_elapsed_time (pauses comprises), s */
  dureeEcouleeS: number;
  /** total_distance, m */
  distanceM: number | null;
  /** total_ascent, m */
  deniveleM: number | null;
  fcMoy: number | null;
  fcMax: number | null;
  puissanceMoy: number | null;
  puissanceNorm: number | null;
}

const nombre = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) ? v : null;

export function resumeDepuisFit(messages: MessagesFit): ResumeActivite {
  if (messages.sessions.length === 0) {
    throw new ErreurFit("Aucune activité dans ce fichier (message « session » absent).");
  }
  if (messages.sessions.length > 1) {
    throw new ErreurFit("Fichier multisport : pas encore pris en charge.");
  }
  const s = messages.sessions[0]!;
  if (!(s.startTime instanceof Date)) {
    throw new ErreurFit("Heure de début absente du fichier.");
  }
  const duree = nombre(s.totalTimerTime);
  if (duree === null) {
    throw new ErreurFit("Durée absente du fichier.");
  }
  const { sport, sousSport } = sportDepuisFit(s.sport, s.subSport);

  return {
    debut: s.startTime,
    sport,
    sousSport,
    sportOrigine: origineFit(s.sport, s.subSport),
    dureeS: duree,
    dureeEcouleeS: nombre(s.totalElapsedTime) ?? duree,
    distanceM: nombre(s.totalDistance),
    deniveleM: nombre(s.totalAscent),
    fcMoy: nombre(s.avgHeartRate),
    fcMax: nombre(s.maxHeartRate),
    puissanceMoy: nombre(s.avgPower),
    puissanceNorm: nombre(s.normalizedPower),
  };
}
