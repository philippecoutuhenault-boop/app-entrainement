/**
 * Charge estimée des séances prévues, avec les seuils et les zones en vigueur
 * à la date de chaque séance et la FC au repos connue. Pur, sans accès à la base.
 */
import { sportDesSeuils, type SportActivite } from "@/lib/fit/sport";
import { fcReposA, type FcReposJour } from "@/lib/metrics/charge/fc-repos";
import { chargeSeancePlanifiee, type ChargeEstimee } from "@/lib/metrics/charge/seance-planifiee";
import { seuilEnVigueur } from "@/lib/metrics/seuil-en-vigueur";
import type { Sport } from "@/lib/metrics/zones";
import type { Structure } from "@/lib/seances/structure";
import type { SeuilAvecZones } from "@/lib/seuils/types";

export interface DonneesCharge {
  /** Tous les seuils (tous sports, toutes dates), avec leurs zones. */
  seuils: SeuilAvecZones[];
  fcRepos: FcReposJour[];
}

export interface SeanceAEstimer {
  /** AAAA-MM-JJ */
  date: string;
  sport: SportActivite;
  structure: Structure | null;
  dureeS: number | null;
  distanceM: number | null;
}

function enVigueur(seuils: readonly SeuilAvecZones[], sport: Sport | null, date: string): SeuilAvecZones | null {
  if (!sport) return null;
  const duSport = seuils.filter((s) => s.seuil.sport === sport).map((s) => ({ ...s, dateEffet: s.seuil.dateEffet }));
  return seuilEnVigueur(duSport, date);
}

export function estimerChargeSeance(s: SeanceAEstimer, d: DonneesCharge): ChargeEstimee {
  const propre = enVigueur(d.seuils, sportDesSeuils(s.sport), s.date);
  const course = enVigueur(d.seuils, "course", s.date);
  return chargeSeancePlanifiee(
    { sport: s.sport, structure: s.structure, dureeS: s.dureeS, distanceM: s.distanceM },
    {
      seuil: propre?.seuil ?? null,
      seuilCourse: course?.seuil ?? null,
      zones: propre?.zones ?? null,
      fcRepos: fcReposA(d.fcRepos, s.date),
    },
  );
}
