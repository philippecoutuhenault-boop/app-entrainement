/**
 * Temps en zones FC (docs/SPEC.md, « Temps en zones »). Pur, sans accès à la base.
 *
 * Chaque échantillon vaut le temps jusqu'au suivant (le dernier, jusqu'à la fin),
 * compté seulement pendant que le chrono tourne : les pauses sont exclues.
 * Un échantillon sans FC compte dans sans_signal. Une FC sous Z1 compte en Z1,
 * au-dessus de la FC max en Z5 : la somme des zones égale la durée avec signal.
 * Sans zones FC (ex. natation), fc vaut null : ce n'est pas une erreur.
 */
import { NUMEROS_ZONE, type NumeroZone, type Zone } from "@/lib/metrics/zones";

export interface Intervalle {
  /** s depuis le début */
  debut: number;
  fin: number;
}

export interface EchantillonFc {
  /** s depuis le début */
  t: number;
  fc: number | null;
}

/** Format de activities.temps_par_zone (secondes entières). */
export interface TempsParZone {
  fc: Record<`${NumeroZone}`, number> | null;
  avec_signal: number;
  sans_signal: number;
}

/** Numéro de zone d'une valeur : la plus haute zone dont le min est atteint, Z1 sinon. */
export function zoneDe(valeur: number, zones: readonly Zone[]): NumeroZone {
  let choisie: NumeroZone = 1;
  for (const z of zones) {
    if ((z.min === null || valeur >= z.min) && z.numero > choisie) choisie = z.numero;
  }
  return choisie;
}

/** Durée de [a, b) qui tombe dans les intervalles (triés, disjoints). */
function chevauchement(a: number, b: number, intervalles: readonly Intervalle[]): number {
  let total = 0;
  for (const i of intervalles) {
    const d = Math.min(b, i.fin) - Math.max(a, i.debut);
    if (d > 0) total += d;
  }
  return total;
}

export function tempsEnZones(
  echantillons: readonly EchantillonFc[],
  actifs: readonly Intervalle[],
  finS: number,
  zonesFc: readonly Zone[],
): TempsParZone {
  const parZone: Record<NumeroZone, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let avec = 0;
  let sans = 0;
  const avecZones = zonesFc.length > 0;

  for (let i = 0; i < echantillons.length; i++) {
    const e = echantillons[i]!;
    const suivant = i + 1 < echantillons.length ? echantillons[i + 1]!.t : finS;
    const d = chevauchement(e.t, suivant, actifs);
    if (d <= 0) continue;
    if (e.fc === null || e.fc <= 0) {
      sans += d;
    } else {
      avec += d;
      if (avecZones) parZone[zoneDe(e.fc, zonesFc)] += d;
    }
  }

  return {
    fc: avecZones
      ? (Object.fromEntries(NUMEROS_ZONE.map((n) => [String(n), Math.round(parZone[n])])) as Record<
          `${NumeroZone}`,
          number
        >)
      : null,
    avec_signal: Math.round(avec),
    sans_signal: Math.round(sans),
  };
}
