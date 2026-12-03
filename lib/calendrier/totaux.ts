/**
 * Totaux d'une semaine du calendrier (lundi → dimanche) : heures, km et D+
 * prévus et réalisés, par sport et au total. Pur, sans accès à la base.
 * Une séance prévue compte à sa date; une activité au jour de son début à
 * Toronto. Prévu et réalisé sont affichés côte à côte, sans écart coloré.
 */
import { ajouterJours, debutSemaine } from "@/lib/dates";
import { SPORTS_ACTIVITE, type SportActivite } from "@/lib/fit/sport";
import { jourActivite } from "@/lib/calendrier/semaines";

export interface Volume {
  nb: number;
  dureeS: number;
  distanceM: number;
  deniveleM: number;
}

export interface SeancePrevueVolume {
  date: string;
  sport: SportActivite;
  dureeS: number | null;
  distanceM: number | null;
  deniveleM: number | null;
}

export interface ActiviteVolume {
  debut: Date;
  sport: SportActivite;
  dureeS: number;
  distanceM: number | null;
  deniveleM: number | null;
}

export interface TotauxColonne {
  parSport: { sport: SportActivite; volume: Volume }[];
  total: Volume;
}

export interface TotauxSemaine {
  /** Lundi de la semaine. */
  lundi: string;
  prevu: TotauxColonne;
  realise: TotauxColonne;
}

export const volumeVide = (): Volume => ({ nb: 0, dureeS: 0, distanceM: 0, deniveleM: 0 });

function ajouter(v: Volume, dureeS: number | null, distanceM: number | null, deniveleM: number | null) {
  v.nb += 1;
  v.dureeS += dureeS ?? 0;
  v.distanceM += distanceM ?? 0;
  v.deniveleM += deniveleM ?? 0;
}

function colonne(elements: { sport: SportActivite; dureeS: number | null; distanceM: number | null; deniveleM: number | null }[]): TotauxColonne {
  const parSport = new Map<SportActivite, Volume>();
  const total = volumeVide();
  for (const e of elements) {
    const v = parSport.get(e.sport) ?? volumeVide();
    ajouter(v, e.dureeS, e.distanceM, e.deniveleM);
    parSport.set(e.sport, v);
    ajouter(total, e.dureeS, e.distanceM, e.deniveleM);
  }
  return {
    parSport: SPORTS_ACTIVITE.flatMap((sport) => {
      const volume = parSport.get(sport);
      return volume ? [{ sport, volume }] : [];
    }),
    total,
  };
}

/** Totaux de la semaine (lundi → dimanche) qui contient cette date. */
export function totauxSemaine(
  date: string,
  prevues: readonly SeancePrevueVolume[],
  activites: readonly ActiviteVolume[],
): TotauxSemaine {
  const lundi = debutSemaine(date);
  const dimanche = ajouterJours(lundi, 6);
  const dans = (jour: string) => jour >= lundi && jour <= dimanche;
  return {
    lundi,
    prevu: colonne(prevues.filter((p) => dans(p.date))),
    realise: colonne(activites.filter((a) => dans(jourActivite(a.debut)))),
  };
}
