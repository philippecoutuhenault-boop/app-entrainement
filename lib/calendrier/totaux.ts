/**
 * Totaux d'une semaine du calendrier (lundi → dimanche) : heures, km, D+ et
 * charge prévus et réalisés, par sport et au total. Pur, sans accès à la base.
 * Une charge inconnue (ou partielle) n'est pas comptée comme 0 : elle est
 * comptée dans chargesIncompletes, et le total de charge est alors un minimum.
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
  /** Somme des charges connues (unité TSS). */
  charge: number;
  /** Séances à charge inconnue, pas encore calculée ou partielle. */
  chargesIncompletes: number;
}

/** Charge d'un élément : null = inconnue; incomplete = connue en partie seulement. */
interface AvecCharge {
  charge?: number | null;
  chargeIncomplete?: boolean;
}

export interface SeancePrevueVolume extends AvecCharge {
  date: string;
  sport: SportActivite;
  dureeS: number | null;
  distanceM: number | null;
  deniveleM: number | null;
}

export interface ActiviteVolume extends AvecCharge {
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

export const volumeVide = (): Volume => ({
  nb: 0,
  dureeS: 0,
  distanceM: 0,
  deniveleM: 0,
  charge: 0,
  chargesIncompletes: 0,
});

type Element = AvecCharge & { dureeS: number | null; distanceM: number | null; deniveleM: number | null };

function ajouter(v: Volume, e: Element) {
  v.nb += 1;
  v.dureeS += e.dureeS ?? 0;
  v.distanceM += e.distanceM ?? 0;
  v.deniveleM += e.deniveleM ?? 0;
  const charge = e.charge ?? null;
  if (charge !== null) v.charge += charge;
  if (charge === null || e.chargeIncomplete) v.chargesIncompletes += 1;
}

function colonne(elements: (Element & { sport: SportActivite })[]): TotauxColonne {
  const parSport = new Map<SportActivite, Volume>();
  const total = volumeVide();
  for (const e of elements) {
    const v = parSport.get(e.sport) ?? volumeVide();
    ajouter(v, e);
    parSport.set(e.sport, v);
    ajouter(total, e);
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

export interface TauxRealisation {
  /** Durée réalisée ÷ prévue, en %, arrondi; null si rien de prévu. */
  duree: number | null;
  /** Charge réalisée ÷ prévue, en %; null si rien de prévu ou charge prévue incomplète. */
  charge: number | null;
  /** Vraie si une charge réalisée manque : le taux de charge est un minimum. */
  chargeMinimum: boolean;
}

/**
 * Taux de réalisation (option de Paramètres, désactivée par défaut) : réalisé
 * ÷ prévu de la semaine, pour la durée et la charge. Une charge prévue
 * incomplète ne donne pas de taux (le prévu n'est qu'un minimum); une charge
 * réalisée incomplète donne un minimum (« ≥ »).
 */
export function tauxRealisation(prevu: Volume | undefined, realise: Volume | undefined): TauxRealisation {
  const r = realise ?? volumeVide();
  const p = prevu ?? volumeVide();
  const pct = (x: number, y: number) => Math.round((x / y) * 100);
  const chargeConnue = p.charge > 0 && p.chargesIncompletes === 0;
  return {
    duree: p.dureeS > 0 ? pct(r.dureeS, p.dureeS) : null,
    charge: chargeConnue ? pct(r.charge, p.charge) : null,
    chargeMinimum: chargeConnue && r.chargesIncompletes > 0,
  };
}

/** « durée 92 % · charge ≥ 88 % »; « — » pour une valeur sans taux. */
export function texteTaux(t: TauxRealisation): string {
  const duree = t.duree === null ? "—" : `${t.duree} %`;
  const charge = t.charge === null ? "—" : `${t.chargeMinimum ? "≥ " : ""}${t.charge} %`;
  return `durée ${duree} · charge ${charge}`;
}
