/**
 * Textes de la charge pour l'interface. Pur, sans accès à la base.
 * Une charge inconnue n'est jamais affichée comme 0.
 */
import { LIBELLES_METHODE, METHODES_CHARGE, type MethodeCharge, type SourceCharge } from "@/lib/metrics/charge/methode";

export const estMethodeCharge = (v: unknown): v is MethodeCharge =>
  typeof v === "string" && (METHODES_CHARGE as readonly string[]).includes(v);

const nf1 = new Intl.NumberFormat("fr-CA", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const nf0 = new Intl.NumberFormat("fr-CA", { maximumFractionDigits: 0 });

/** Charge avec 1 décimale (ex. « 72,4 »), « — » si inconnue. */
export function formaterCharge(charge: number | null): string {
  return charge === null ? "—" : nf1.format(charge);
}

/** Charge arrondie à l'unité pour les cartes et les totaux. */
export function chargeCourte(charge: number | null): string {
  return charge === null ? "—" : nf0.format(charge);
}

export interface ChargeAffichee {
  charge: number | null;
  methode: MethodeCharge | null;
}

/** Charge d'une activité sur une carte : « 72 », « ? » si inconnue, « … » si pas encore calculée. */
export function texteChargeRealisee(c: ChargeAffichee): string {
  if (c.methode === null) return "…";
  if (c.methode === "inconnue" || c.charge === null) return "?";
  return chargeCourte(c.charge);
}

/** Méthode lisible, avec la précision « résumé » quand le flux manquait. */
export function libelleMethode(methode: MethodeCharge | null, source: SourceCharge | null = null): string {
  if (methode === null) return "À calculer";
  const base = LIBELLES_METHODE[methode];
  return source === "resume" ? `${base}, estimée à partir du résumé` : base;
}

/** Charge estimée d'une séance prévue : « 58 », « ≥ 58 » si partielle, « — » si inconnue. */
export function texteChargePrevue(c: { charge: number | null; partielle: boolean }): string {
  if (c.charge === null) return "—";
  return c.partielle ? `≥ ${chargeCourte(c.charge)}` : chargeCourte(c.charge);
}

/** Découplage (ex. « 4,8 % »). */
export function formaterDecouplage(pct: number | null): string {
  return pct === null ? "—" : `${nf1.format(pct)} %`;
}
