/**
 * Données affichées par le calendrier : cartes par jour et totaux par semaine.
 * Pur, sans accès à la base; les objets sont sérialisables (composant client).
 */
import { ajouterJours, debutSemaine } from "@/lib/dates";
import type { SousSport, SportActivite } from "@/lib/fit/sport";
import { formaterHeure } from "@/lib/format";
import { jourActivite } from "@/lib/calendrier/semaines";
import { totauxSemaine, type TotauxSemaine } from "@/lib/calendrier/totaux";
import type { ChargeEstimee } from "@/lib/metrics/charge/seance-planifiee";
import type { MethodeCharge } from "@/lib/metrics/charge/methode";
import type { ActiviteCalendrier, SeancePrevue } from "@/lib/seances/types";
import type { TypeSeance } from "@/lib/theme/palette";

export interface CartePrevue {
  id: string;
  date: string;
  ordre: number;
  titre: string;
  sport: SportActivite;
  sousSport: SousSport | null;
  type: TypeSeance | null;
  dureeS: number | null;
  distanceM: number | null;
  deniveleM: number | null;
  /** Charge estimée (null = inconnue). */
  charge: number | null;
  /** Vraie si des étapes n'ont pas pu être comptées. */
  chargePartielle: boolean;
}

export interface CarteRealisee {
  id: string;
  jour: string;
  /** « 7 h 05 » à Toronto. */
  heure: string;
  sport: SportActivite;
  sousSport: SousSport | null;
  type: TypeSeance | null;
  dureeS: number;
  distanceM: number | null;
  deniveleM: number | null;
  charge: number | null;
  /** null = pas encore calculée. */
  methodeCharge: MethodeCharge | null;
}

const SANS_CHARGE: ChargeEstimee = { charge: null, partielle: false };

export function versCartePrevue(s: SeancePrevue, charge: ChargeEstimee = SANS_CHARGE): CartePrevue {
  return {
    id: s.id,
    date: s.date,
    ordre: s.ordre,
    titre: s.titre,
    sport: s.sport,
    sousSport: s.sousSport,
    type: s.type,
    dureeS: s.dureeS,
    distanceM: s.distanceM,
    deniveleM: s.deniveleM,
    charge: charge.charge,
    chargePartielle: charge.partielle,
  };
}

export function versCarteRealisee(a: ActiviteCalendrier): CarteRealisee {
  return {
    id: a.id,
    jour: jourActivite(a.debut),
    heure: formaterHeure(a.debut),
    sport: a.sport,
    sousSport: a.sousSport,
    type: a.type,
    dureeS: a.dureeS,
    distanceM: a.distanceM,
    deniveleM: a.deniveleM,
    charge: a.charge,
    methodeCharge: a.methodeCharge,
  };
}

/** Séances prévues d'un jour, dans l'ordre de la journée. */
export function prevuesDuJour(cartes: readonly CartePrevue[], date: string): CartePrevue[] {
  return cartes.filter((c) => c.date === date).sort((a, b) => a.ordre - b.ordre || a.titre.localeCompare(b.titre));
}

/** Activités réalisées d'un jour, dans l'ordre de l'heure de début. */
export function realiseesDuJour(cartes: readonly CarteRealisee[], date: string): CarteRealisee[] {
  return cartes.filter((c) => c.jour === date);
}

/** Totaux de chaque semaine (lundis donnés), à partir des cartes affichées. */
export function totauxDesSemaines(
  lundis: readonly string[],
  prevues: readonly CartePrevue[],
  realisees: readonly CarteRealisee[],
): TotauxSemaine[] {
  // Les cartes réalisées portent déjà leur jour de Toronto : on le reprend à midi UTC,
  // qui reste ce jour-là à Toronto.
  const activites = realisees.map((r) => ({
    ...r,
    debut: new Date(`${r.jour}T12:00:00Z`),
    // Inconnue ou pas encore calculée : jamais comptée comme 0.
    charge: r.methodeCharge === null || r.methodeCharge === "inconnue" ? null : r.charge,
  }));
  const prev = prevues.map((p) => ({ ...p, chargeIncomplete: p.chargePartielle }));
  return lundis.map((l) => totauxSemaine(l, prev, activites));
}

/** Déplace une carte prévue à une autre date, en dernier ce jour-là (mise à jour optimiste). */
export function deplacerCarte(cartes: readonly CartePrevue[], id: string, date: string): CartePrevue[] {
  const ordre = Math.max(-1, ...cartes.filter((c) => c.date === date && c.id !== id).map((c) => c.ordre)) + 1;
  return cartes.map((c) => (c.id === id ? { ...c, date, ordre } : c));
}

/** Lundis des semaines couvertes par une période. */
export function lundisDe(debut: string, fin: string): string[] {
  const lundis: string[] = [];
  for (let l = debutSemaine(debut); l <= fin; l = ajouterJours(l, 7)) lundis.push(l);
  return lundis;
}

const km = new Intl.NumberFormat("fr-CA", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Durée compacte « 1:05 » (h:mm), « — » si nulle. */
export function hm(secondes: number | null): string {
  if (!secondes) return "—";
  const min = Math.round(secondes / 60);
  return `${Math.floor(min / 60)}:${String(min % 60).padStart(2, "0")}`;
}

/** « 12,3 km », « — » si absente ou nulle. */
export function kmCourt(metres: number | null): string {
  return metres ? `${km.format(metres / 1000)} km` : "—";
}

/** « 150 m D+ », vide si absent ou nul. */
export function dPlus(metres: number | null): string {
  return metres ? `${Math.round(metres)} m D+` : "";
}
