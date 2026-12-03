/**
 * Découplage aérobie. Pur, sans accès à la base.
 * La séance est coupée en deux moitiés (en temps), hors échauffement de 10 min.
 * EF = vitesse (ou puissance) moyenne / FC moyenne de la moitié.
 * Découplage (%) = (EF1 − EF2) / EF1 × 100. Sous 5 % = bonne endurance de base.
 * Calculé seulement pour une sortie de plus de 60 min majoritairement en Z1–Z2.
 */
import { TROU_MAX_S } from "@/lib/metrics/charge/serie";
import type { TempsParZone } from "@/lib/metrics/temps-en-zones";

export const ECHAUFFEMENT_S = 600;
export const DUREE_MIN_DECOUPLAGE_S = 3600;

/**
 * Découplage d'un flux (valeur = vitesse ou puissance). Seuls les échantillons
 * qui ont à la fois une FC et une valeur comptent, pondérés par leur durée.
 * null si une moitié est vide.
 */
export function decouplage(
  temps: readonly number[],
  fc: readonly (number | null)[],
  valeur: readonly (number | null)[],
  echauffementS: number = ECHAUFFEMENT_S,
): number | null {
  const points: { t: number; dt: number; fc: number; v: number }[] = [];
  for (let i = 0; i < temps.length; i++) {
    const t = temps[i]!;
    if (t < echauffementS) continue;
    const f = fc[i];
    const v = valeur[i];
    if (f == null || v == null || f <= 0 || !Number.isFinite(f) || !Number.isFinite(v)) continue;
    const suivant = i + 1 < temps.length ? temps[i + 1]! : t + 1;
    points.push({ t, dt: Math.min(Math.max(0, suivant - t), TROU_MAX_S), fc: f, v });
  }
  if (points.length < 2) return null;
  const milieu = (points[0]!.t + points[points.length - 1]!.t + points[points.length - 1]!.dt) / 2;
  const ef = (moitie: typeof points) => {
    const duree = moitie.reduce((a, p) => a + p.dt, 0);
    if (duree <= 0) return null;
    const fcMoy = moitie.reduce((a, p) => a + p.fc * p.dt, 0) / duree;
    const vMoy = moitie.reduce((a, p) => a + p.v * p.dt, 0) / duree;
    return fcMoy > 0 ? vMoy / fcMoy : null;
  };
  const ef1 = ef(points.filter((p) => p.t < milieu));
  const ef2 = ef(points.filter((p) => p.t >= milieu));
  if (ef1 === null || ef2 === null || ef1 <= 0) return null;
  return ((ef1 - ef2) / ef1) * 100;
}

/** La sortie dure-t-elle plus de 60 min, avec plus de la moitié du temps FC en Z1–Z2 ? */
export function decouplageApplicable(dureeS: number, tempsParZone: TempsParZone | null): boolean {
  if (dureeS <= DUREE_MIN_DECOUPLAGE_S || !tempsParZone?.fc) return false;
  const z = tempsParZone.fc;
  const total = z["1"] + z["2"] + z["3"] + z["4"] + z["5"];
  return total > 0 && (z["1"] + z["2"]) / total > 0.5;
}
