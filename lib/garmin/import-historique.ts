/**
 * Import de l'historique Garmin (docs/SPEC.md, « Import de l'historique
 * Garmin »). Pur : le client Garmin et le dépôt sont fournis par l'appelant,
 * l'état est gardé par l'appelant (app_metadata du compte).
 *
 * La période est découpée en tranches de 7 jours, de la plus récente à la plus
 * ancienne. Chaque appel à avancerImport traite des tranches jusqu'à épuiser
 * son budget de temps, puis rend l'état : le curseur ne recule qu'après une
 * tranche terminée. Une tranche interrompue est refaite en entier, sans
 * doublon (activités déjà connues sautées, santé réécrite par upsert).
 */
import { ajouterJours, aujourdhui, estDateValide, joursEntre } from "@/lib/dates";
import { formaterHeure } from "@/lib/format";
import type { ClientGarmin } from "@/lib/garmin/client";
import { ErreurGarmin, MESSAGE_CLE_REFUSEE } from "@/lib/garmin/erreur";
import { decouperPeriode, JOURS_PAR_TRANCHE, type Periode } from "@/lib/garmin/points-acces";
import {
  CleRefusee,
  compteursVides,
  MAX_ERREURS,
  synchroniserPeriode,
  tronquer,
  TropDAppels,
  type Compteurs,
  type DepotSynchro,
} from "@/lib/garmin/synchro";

/** Clé du champ dans app_metadata. */
export const CHAMP_IMPORT = "garmin_import";

/** On ne remonte pas plus loin que 5 ans. */
export const ANNEES_MAX = 5;

/** Pause après un 429 : Retry-After, borné entre 1 min et 1 h (1 min par défaut). */
export const PAUSE_MIN_S = 60;
export const PAUSE_MAX_S = 3600;
/** Pause quand Garmin ne répond pas. */
export const PAUSE_INJOIGNABLE_S = 300;

export type StatutImport =
  | "en_cours"
  | "pause"
  | "termine"
  | "limite_atteinte"
  | "cle_refusee"
  | "erreur"
  | "annule";

const STATUTS: readonly StatutImport[] = [
  "en_cours",
  "pause",
  "termine",
  "limite_atteinte",
  "cle_refusee",
  "erreur",
  "annule",
];

/** Statuts où « Reprendre » a un sens (clé refusée : une fois la clé corrigée). */
export const STATUTS_A_REPRENDRE: readonly StatutImport[] = ["en_cours", "pause", "erreur", "cle_refusee"];

export interface EtatImport extends Compteurs {
  /** Première date importée (choisie). */
  dateDebut: string;
  /** Dernière date importée (jour du lancement). */
  dateFin: string;
  /** Fin de la prochaine tranche à traiter; null quand tout est fait. */
  curseur: string | null;
  statut: StatutImport;
  /** Instant ISO avant lequel on ne reprend pas (pause après un 429). */
  repriseApres: string | null;
  /** Instants ISO. */
  lance: string;
  misAJour: string;
  tranchesFaites: number;
  tranchesTotal: number;
  /** Premières erreurs gardées (au plus MAX_ERREURS), et leur nombre total. */
  erreurs: string[];
  nbErreurs: number;
  /** Garmin a refusé la liste d'activités de la tranche qui finit à cette date. */
  limiteActivites: string | null;
  /** Garmin a refusé la santé jusqu'à cette date (la plus récente tranche refusée). */
  limiteSante: string | null;
}

export class ErreurImport extends Error {}

/** Même jour, 12 mois plus tôt (date par défaut du formulaire). */
export function ilYaDouzeMois(jour: string): string {
  const [a, m, j] = jour.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(a - 1, m - 1, j)).toISOString().slice(0, 10);
}

/** Date la plus ancienne permise. */
export function dateMinimum(jour: string): string {
  const [a, m, j] = jour.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(a - ANNEES_MAX, m - 1, j)).toISOString().slice(0, 10);
}

/** Nouvel import de dateDebut jusqu'à aujourd'hui (Toronto). */
export function demarrerImport(dateDebut: string, maintenant: Date): EtatImport {
  const fin = aujourdhui(maintenant);
  if (!estDateValide(dateDebut)) throw new ErreurImport("Date de début invalide (AAAA-MM-JJ).");
  if (dateDebut > fin) throw new ErreurImport("La date de début doit être passée.");
  if (dateDebut < dateMinimum(fin)) {
    throw new ErreurImport(`On ne remonte pas avant le ${dateMinimum(fin)} (${ANNEES_MAX} ans).`);
  }
  const iso = maintenant.toISOString();
  return {
    dateDebut,
    dateFin: fin,
    curseur: fin,
    statut: "en_cours",
    repriseApres: null,
    lance: iso,
    misAJour: iso,
    tranchesFaites: 0,
    tranchesTotal: decouperPeriode(dateDebut, fin).length,
    ...compteursVides(),
    erreurs: [],
    nbErreurs: 0,
    limiteActivites: null,
    limiteSante: null,
  };
}

/** Tranche qui finit au curseur. */
function trancheAuCurseur(curseur: string, dateDebut: string): Periode {
  const debut = ajouterJours(curseur, -(JOURS_PAR_TRANCHE - 1));
  return { debut: debut < dateDebut ? dateDebut : debut, fin: curseur };
}

export interface OptionsAvancer {
  client: ClientGarmin;
  depot: DepotSynchro;
  /** Temps de travail maximal de cet appel, en ms (on ne commence pas de tranche au-delà). */
  budgetMs: number;
  maintenant?: () => Date;
}

/** Vrai si l'import peut avancer maintenant (en cours, pause échue, erreur ou clé refusée à reprendre). */
export function peutAvancer(etat: EtatImport, maintenant: Date): boolean {
  if (!STATUTS_A_REPRENDRE.includes(etat.statut) || etat.curseur === null) return false;
  if (etat.statut === "pause" && etat.repriseApres && new Date(etat.repriseApres) > maintenant) return false;
  return true;
}

const borner = (s: number, min: number, max: number) => Math.min(max, Math.max(min, s));

/**
 * Traite des tranches jusqu'au budget. Ne lève jamais : un 429 met en pause,
 * un 401 arrête (clé refusée), une période refusée arrête (limite atteinte),
 * une autre erreur est notée et l'import peut être repris.
 */
export async function avancerImport(depart: EtatImport, options: OptionsAvancer): Promise<EtatImport> {
  const maintenant = options.maintenant ?? (() => new Date());
  const t0 = maintenant();
  if (!peutAvancer(depart, t0)) return depart;

  const etat: EtatImport = {
    ...depart,
    activites: { ...depart.activites },
    journees: { ...depart.journees },
    erreurs: [...depart.erreurs],
    statut: "en_cours",
    repriseApres: null,
  };
  const noterErreur = (message: string) => {
    etat.nbErreurs += 1;
    if (etat.erreurs.length < MAX_ERREURS) etat.erreurs.push(tronquer(message));
  };
  const pause = (secondes: number) => {
    etat.statut = "pause";
    etat.repriseApres = new Date(maintenant().getTime() + secondes * 1000).toISOString();
  };

  try {
    while (etat.curseur !== null && maintenant().getTime() - t0.getTime() < options.budgetMs) {
      const tranche = trancheAuCurseur(etat.curseur, etat.dateDebut);
      const bilan = await synchroniserPeriode(tranche, {
        client: options.client,
        depot: options.depot,
        compteurs: etat,
        noterErreur: (m) => noterErreur(`${tranche.debut} → ${tranche.fin} · ${m}`),
      });
      if (bilan.activitesRefusees) {
        etat.statut = "limite_atteinte";
        etat.limiteActivites = tranche.fin;
        break;
      }
      if (bilan.santeRefusee && etat.limiteSante === null) etat.limiteSante = tranche.fin;

      etat.tranchesFaites += 1;
      const suivant = ajouterJours(tranche.debut, -1);
      etat.curseur = suivant < etat.dateDebut ? null : suivant;
    }
    if (etat.curseur === null && etat.statut === "en_cours") etat.statut = "termine";
  } catch (e) {
    if (e instanceof CleRefusee || (e instanceof ErreurGarmin && e.message === MESSAGE_CLE_REFUSEE)) {
      etat.statut = "cle_refusee";
      noterErreur(MESSAGE_CLE_REFUSEE);
    } else if (e instanceof TropDAppels) {
      pause(borner(e.reessayerApresS ?? PAUSE_MIN_S, PAUSE_MIN_S, PAUSE_MAX_S));
    } else if (e instanceof ErreurGarmin) {
      noterErreur(e.message);
      pause(PAUSE_INJOIGNABLE_S);
    } else {
      console.error("Import de l'historique Garmin : échec", e);
      noterErreur("Import interrompu par une erreur inattendue. Reprends-le plus tard.");
      etat.statut = "erreur";
    }
  }

  etat.misAJour = maintenant().toISOString();
  return etat;
}

export function annulerImport(etat: EtatImport, maintenant: Date): EtatImport {
  if (!STATUTS_A_REPRENDRE.includes(etat.statut)) return etat;
  return { ...etat, statut: "annule", repriseApres: null, misAJour: maintenant.toISOString() };
}

// ---------------------------------------------------------------- lecture

type Objet = Record<string, unknown>;
const estObjet = (v: unknown): v is Objet => typeof v === "object" && v !== null && !Array.isArray(v);
const entier = (v: unknown): number => (typeof v === "number" && Number.isInteger(v) && v >= 0 ? v : 0);
const date = (v: unknown): string | null => (typeof v === "string" && estDateValide(v) ? v : null);
const instant = (v: unknown): string | null =>
  typeof v === "string" && !Number.isNaN(new Date(v).getTime()) ? v : null;

/** État lu dans app_metadata, ou null s'il n'y a jamais eu d'import (ou s'il est illisible). */
export function lireEtatImport(metadonnees: Objet | null | undefined): EtatImport | null {
  const r = metadonnees?.[CHAMP_IMPORT];
  if (!estObjet(r)) return null;
  const dateDebut = date(r.dateDebut);
  const dateFin = date(r.dateFin);
  const lance = instant(r.lance);
  const statut = STATUTS.find((s) => s === r.statut);
  if (!dateDebut || !dateFin || !lance || !statut) return null;
  const a = estObjet(r.activites) ? r.activites : {};
  const j = estObjet(r.journees) ? r.journees : {};
  return {
    dateDebut,
    dateFin,
    curseur: date(r.curseur),
    statut,
    repriseApres: instant(r.repriseApres),
    lance,
    misAJour: instant(r.misAJour) ?? lance,
    tranchesFaites: entier(r.tranchesFaites),
    tranchesTotal: entier(r.tranchesTotal),
    activites: { ajoutees: entier(a.ajoutees), doublons: entier(a.doublons), dejaSynchronisees: entier(a.dejaSynchronisees) },
    journees: { ajoutees: entier(j.ajoutees), misesAJour: entier(j.misesAJour) },
    erreurs: Array.isArray(r.erreurs) ? r.erreurs.filter((e): e is string => typeof e === "string").slice(0, MAX_ERREURS) : [],
    nbErreurs: entier(r.nbErreurs),
    limiteActivites: date(r.limiteActivites),
    limiteSante: date(r.limiteSante),
  };
}

// ---------------------------------------------------------------- affichage

/** Avancement de 0 à 100. */
export function pourcentImport(etat: EtatImport): number {
  if (etat.statut === "termine") return 100;
  if (etat.tranchesTotal === 0) return 0;
  return Math.min(100, Math.round((etat.tranchesFaites / etat.tranchesTotal) * 100));
}

/** Période déjà couverte, ex. « 2026-09-01 → 2026-12-01 », ou null si rien n'est fait. */
export function periodeCouverte(etat: EtatImport): string | null {
  if (etat.tranchesFaites === 0) return null;
  const debut = etat.curseur === null ? etat.dateDebut : ajouterJours(etat.curseur, 1);
  return `${debut} → ${etat.dateFin}`;
}

/** Secondes avant la reprise (0 si on peut reprendre). */
export function secondesAvantReprise(etat: EtatImport, maintenant: Date): number {
  if (etat.statut !== "pause" || !etat.repriseApres) return 0;
  return Math.max(0, Math.ceil((new Date(etat.repriseApres).getTime() - maintenant.getTime()) / 1000));
}

/** Phrase d'état affichée sous la barre de progression. */
export function libelleEtatImport(etat: EtatImport): string {
  switch (etat.statut) {
    case "en_cours":
      return "Import en cours.";
    case "pause":
      return etat.repriseApres
        ? `Pause : Garmin limite les appels. Reprise vers ${formaterHeure(new Date(etat.repriseApres))}.`
        : "Pause.";
    case "termine":
      return `Import terminé : ${etat.dateDebut} → ${etat.dateFin}.`;
    case "limite_atteinte":
      return `Garmin refuse les activités avant le ${ajouterJours(etat.limiteActivites ?? etat.dateDebut, 1)} : l'import s'est arrêté à cette date.`;
    case "cle_refusee":
      return `${MESSAGE_CLE_REFUSEE} : import arrêté. Corrige la clé, puis reprends.`;
    case "erreur":
      return "Import interrompu par une erreur. Tu peux le reprendre : il repart de la dernière tranche terminée.";
    case "annule":
      return "Import annulé.";
  }
}

/** Nombre de jours de la période choisie (pour l'aperçu du formulaire). */
export const joursAImporter = (dateDebut: string, dateFin: string) => joursEntre(dateDebut, dateFin) + 1;
