/**
 * Charge par la fréquence cardiaque : TRIMP de Banister seconde par seconde,
 * ramené à l'échelle TSS (1 h à LT2 = 100). Pur, sans accès à la base.
 *
 * HRr = (FC − FC_repos) / (FC_max − FC_repos), borné à [0, 1]
 * TRIMP = Σ Δt_min × HRr × 0,64 × e^(1,92 × HRr)
 * hrTSS = TRIMP / TRIMP(1 h à LT2) × 100
 */
import { TROU_MAX_S } from "@/lib/metrics/charge/serie";

export interface ParametresFc {
  fcRepos: number;
  fcMax: number;
  lt2Fc: number;
}

export function fcReserve(fc: number, fcRepos: number, fcMax: number): number {
  if (fcMax <= fcRepos) return 0;
  return Math.min(1, Math.max(0, (fc - fcRepos) / (fcMax - fcRepos)));
}

const poids = (hrr: number) => hrr * 0.64 * Math.exp(1.92 * hrr);

/** TRIMP d'une durée à FC constante. */
export function trimpConstant(dureeS: number, fc: number, fcRepos: number, fcMax: number): number {
  return (Math.max(0, dureeS) / 60) * poids(fcReserve(fc, fcRepos, fcMax));
}

/**
 * TRIMP d'un flux : chaque échantillon vaut jusqu'au suivant (au plus
 * TROU_MAX_S, au-delà c'est une pause), le dernier 1 s. Sans FC : ignoré.
 */
export function trimp(
  temps: readonly number[],
  fc: readonly (number | null)[],
  fcRepos: number,
  fcMax: number,
): number {
  let total = 0;
  for (let i = 0; i < temps.length; i++) {
    const v = fc[i];
    if (v === null || v === undefined || !Number.isFinite(v) || v <= 0) continue;
    const suivant = i + 1 < temps.length ? temps[i + 1]! : temps[i]! + 1;
    const dt = Math.min(Math.max(0, suivant - temps[i]!), TROU_MAX_S);
    total += (dt / 60) * poids(fcReserve(v, fcRepos, fcMax));
  }
  return total;
}

/** TRIMP de référence : 1 h à LT2. */
export function trimpReference(p: ParametresFc): number {
  return trimpConstant(3600, p.lt2Fc, p.fcRepos, p.fcMax);
}

/** hrTSS d'un TRIMP; 0 si les seuils ne permettent pas le calcul. */
export function hrTss(valeurTrimp: number, p: ParametresFc): number {
  const ref = trimpReference(p);
  return ref > 0 ? (valeurTrimp / ref) * 100 : 0;
}

/** hrTSS d'une durée à FC constante (séance planifiée, ou activité sans flux). */
export function hrTssConstant(dureeS: number, fc: number, p: ParametresFc): number {
  return hrTss(trimpConstant(dureeS, fc, p.fcRepos, p.fcMax), p);
}

/** Les seuils FC sont-ils utilisables ? */
export function parametresFcValides(p: Partial<ParametresFc>): p is ParametresFc {
  return (
    typeof p.fcRepos === "number" &&
    typeof p.fcMax === "number" &&
    typeof p.lt2Fc === "number" &&
    p.fcMax > p.fcRepos &&
    p.lt2Fc > p.fcRepos
  );
}
