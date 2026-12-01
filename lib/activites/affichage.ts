/**
 * Lignes d'affichage du temps en zones d'une activité. Pur, sans accès à la base.
 * Les bornes reflètent la règle de classement : Z1 inclut tout ce qui est sous
 * Z2, Z5 tout ce qui atteint son minimum.
 */
import type { TempsParZone } from "@/lib/metrics/temps-en-zones";
import { NUMEROS_ZONE, type NumeroZone, type Zone } from "@/lib/metrics/zones";

export interface LigneZoneActivite {
  numero: NumeroZone;
  /** ex. « < 140 », « 140–160 », « ≥ 183 » (bpm); « — » si inconnues */
  bornes: string;
  secondes: number;
  /** part du temps avec signal FC, de 0 à 100 */
  pourcent: number;
}

function bornes(numero: NumeroZone, zones: readonly Zone[]): string {
  const z = zones.find((x) => x.numero === numero);
  const suivante = zones.find((x) => x.numero === numero + 1);
  if (numero === 1) return suivante?.min != null ? `< ${suivante.min}` : "—";
  if (numero === 5) return z?.min != null ? `≥ ${z.min}` : "—";
  if (z?.min != null && suivante?.min != null) return `${z.min}–${suivante.min - 1}`;
  return "—";
}

/** null si l'activité n'a pas de zones FC (ex. natation, sport sans seuil). */
export function lignesTempsEnZones(
  temps: TempsParZone | null,
  zonesFc: readonly Zone[],
): LigneZoneActivite[] | null {
  if (!temps?.fc) return null;
  const total = NUMEROS_ZONE.reduce((s, n) => s + temps.fc![`${n}`], 0);
  return NUMEROS_ZONE.map((numero) => {
    const secondes = temps.fc![`${numero}`];
    return {
      numero,
      bornes: bornes(numero, zonesFc),
      secondes,
      pourcent: total > 0 ? Math.round((secondes / total) * 1000) / 10 : 0,
    };
  });
}
