/**
 * Recalcul de la charge : activités en attente (methode_charge vide) puis
 * reconstruction complète de daily_metrics. Sans accès direct à la base :
 * tout passe par un DepotCharge (session ou clé secrète), ce qui le rend
 * testable avec un dépôt en mémoire.
 *
 * Seuils : ceux du sport en vigueur à la date de l'activité (jour de Toronto),
 * et ceux de la course pour la FC des sports sans FC propre.
 */
import { aujourdhui, dateLocale } from "@/lib/dates";
import { sportDesSeuils, type SousSport, type SportActivite } from "@/lib/fit/sport";
import { decouplage, decouplageApplicable } from "@/lib/metrics/charge/decouplage";
import { fcReposA, type FcReposJour } from "@/lib/metrics/charge/fc-repos";
import {
  calculerChargeActivite,
  type FluxCharge,
  type MethodeCharge,
  type ResultatCharge,
} from "@/lib/metrics/charge/methode";
import { construireDailyMetrics, type ChargeJour, type LigneMetrique } from "@/lib/metrics/charge/quotidien";
import { seuilEnVigueur } from "@/lib/metrics/seuil-en-vigueur";
import type { TempsParZone } from "@/lib/metrics/temps-en-zones";
import type { Sport, ValeursSeuil } from "@/lib/metrics/zones";

export interface ActiviteACalculer {
  id: string;
  debut: Date;
  sport: SportActivite;
  sousSport: SousSport | null;
  dureeS: number;
  distanceM: number | null;
  fcMoy: number | null;
  puissanceNorm: number | null;
  tempsParZone: TempsParZone | null;
}

export interface SeuilDate extends ValeursSeuil {
  sport: Sport;
  /** AAAA-MM-JJ */
  dateEffet: string;
}

export interface ChargeCalculee extends ResultatCharge {
  decouplagePct: number | null;
}

export interface ChargeActivite {
  debut: Date;
  sport: SportActivite;
  charge: number | null;
  methode: MethodeCharge | null;
}

export interface DepotCharge {
  /** Activités dont la charge est à calculer, les plus anciennes d'abord. */
  activitesACalculer(limite: number): Promise<ActiviteACalculer[]>;
  compterACalculer(): Promise<number>;
  flux(activiteId: string): Promise<FluxCharge | null>;
  seuils(): Promise<SeuilDate[]>;
  fcRepos(): Promise<FcReposJour[]>;
  enregistrerCharge(activiteId: string, charge: ChargeCalculee): Promise<void>;
  /** Toutes les activités (début, sport, charge). */
  chargesActivites(): Promise<ChargeActivite[]>;
  remplacerDailyMetrics(lignes: LigneMetrique[]): Promise<void>;
}

/** Calcul complet d'une activité (charge, méthode, découplage). Pur. */
export function calculerActivite(
  a: ActiviteACalculer,
  flux: FluxCharge | null,
  seuils: readonly SeuilDate[],
  fcRepos: readonly FcReposJour[],
): ChargeCalculee {
  const jour = dateLocale(a.debut);
  const enVigueur = (s: Sport | null) => (s ? seuilEnVigueur(seuils.filter((x) => x.sport === s), jour) : null);
  const r = calculerChargeActivite({
    sport: a.sport,
    sousSport: a.sousSport,
    dureeS: a.dureeS,
    distanceM: a.distanceM,
    fcMoy: a.fcMoy,
    puissanceNorm: a.puissanceNorm,
    flux,
    seuil: enVigueur(sportDesSeuils(a.sport)),
    seuilCourse: enVigueur("course"),
    fcRepos: fcReposA(fcRepos, jour),
  });

  let decouplagePct: number | null = null;
  if (flux?.fc && decouplageApplicable(a.dureeS, a.tempsParZone)) {
    const velo = a.sport === "velo_route" || a.sport === "home_trainer";
    const valeur = velo ? flux.puissance : flux.vitesse;
    const d = valeur ? decouplage(flux.temps, flux.fc, valeur) : null;
    if (d !== null && Number.isFinite(d) && Math.abs(d) < 1000) decouplagePct = Math.round(d * 100) / 100;
  }
  return { ...r, decouplagePct };
}

/** Lignes de daily_metrics à partir des charges des activités, jusqu'à aujourd'hui. Pur. */
export function lignesDailyMetrics(activites: readonly ChargeActivite[], maintenant: Date = new Date()): LigneMetrique[] {
  const jours: ChargeJour[] = activites.map((a) => ({ jour: dateLocale(a.debut), sport: a.sport, charge: a.charge }));
  const fin = jours.reduce((m, j) => (j.jour > m ? j.jour : m), aujourdhui(maintenant));
  return construireDailyMetrics(jours, fin);
}

export async function reconstruireDailyMetrics(depot: DepotCharge, maintenant: Date = new Date()): Promise<number> {
  const lignes = lignesDailyMetrics(await depot.chargesActivites(), maintenant);
  await depot.remplacerDailyMetrics(lignes);
  return lignes.length;
}

export interface OptionsRecalcul {
  /** Temps de travail maximal (ms); on ne commence plus de lot après. */
  budgetMs: number;
  /** Reconstruire daily_metrics même si aucune activité n'a été calculée. */
  reconstruire?: boolean;
  tailleLot?: number;
  horloge?: () => number;
  /** Instant de référence de « aujourd'hui » (tests). */
  maintenant?: Date;
}

export interface BilanRecalcul {
  traitees: number;
  restantes: number;
  lignesQuotidiennes: number | null;
}

/**
 * Calcule les activités en attente dans le budget, puis reconstruit
 * daily_metrics si au moins une activité a changé (ou si demandé : la synchro
 * le demande toujours, pour prolonger daily_metrics jusqu'à aujourd'hui avec
 * une charge de 0 les jours de repos).
 */
export async function traiterChargesEnAttente(depot: DepotCharge, options: OptionsRecalcul): Promise<BilanRecalcul> {
  const horloge = options.horloge ?? Date.now;
  const fin = horloge() + options.budgetMs;
  const lot = options.tailleLot ?? 20;
  let traitees = 0;
  let contexte: { seuils: SeuilDate[]; fcRepos: FcReposJour[] } | null = null;

  while (horloge() < fin) {
    const activites = await depot.activitesACalculer(lot);
    if (activites.length === 0) break;
    contexte ??= { seuils: await depot.seuils(), fcRepos: await depot.fcRepos() };
    for (const a of activites) {
      if (horloge() >= fin) break;
      const flux = await depot.flux(a.id);
      await depot.enregistrerCharge(a.id, calculerActivite(a, flux, contexte.seuils, contexte.fcRepos));
      traitees += 1;
    }
  }

  const lignesQuotidiennes =
    traitees > 0 || options.reconstruire ? await reconstruireDailyMetrics(depot, options.maintenant ?? new Date()) : null;
  return { traitees, restantes: await depot.compterACalculer(), lignesQuotidiennes };
}

/** Sports d'activité dont la charge dépend d'un seuil de ce sport. */
export function sportsTouchesParSeuil(sport: Sport): SportActivite[] {
  switch (sport) {
    case "velo":
      return ["velo_route", "home_trainer"];
    case "natation":
      return ["natation"];
    default:
      // Les seuils de course valent pour le trail et la randonnée, et donnent
      // la FC des sports sans FC propre (natation, musculation, autre).
      return ["course", "trail", "randonnee", "natation", "musculation", "autre"];
  }
}
