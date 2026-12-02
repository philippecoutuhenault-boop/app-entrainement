/**
 * Synchro Garmin : activités (.FIT zippé → même import que 1d) et santé
 * (wellness_daily) d'une période : les 3 derniers jours pour la synchro
 * quotidienne, des tranches de 7 jours pour l'import de l'historique. Sans accès direct au réseau ni à la
 * base : le client Garmin et le dépôt sont fournis par l'appelant.
 */
import { expliquerErreur } from "@/lib/activites/erreur-base";
import { importerOctetsFit, type DepotImport } from "@/lib/activites/import-commun";
import { dateLocale } from "@/lib/dates";
import type { ClientGarmin, ResultatAppel } from "@/lib/garmin/client";
import { ErreurGarmin, estRefus, MESSAGE_CLE_REFUSEE } from "@/lib/garmin/erreur";
import { activitesDeLaListe, santeParJour, type ActiviteListe, type ValeursSante } from "@/lib/garmin/lecture";
import {
  cheminListeActivites,
  cheminsDiagnostic,
  TAILLE_PAGE_ACTIVITES,
  troisDerniersJours,
  type Periode,
  type TypeDiagnostic,
} from "@/lib/garmin/points-acces";
import { ErreurZip, extraireFit } from "@/lib/garmin/zip";

export type Declencheur = "cron" | "manuel";

/** Nombre d'erreurs gardées (le résultat est conservé dans les métadonnées du compte). */
export const MAX_ERREURS = 10;
const MAX_LONGUEUR_ERREUR = 200;

export interface ResultatSynchro {
  /** Instants ISO de début et de fin. */
  debut: string;
  fin: string;
  declencheur: Declencheur;
  periode: Periode;
  activites: { ajoutees: number; doublons: number; dejaSynchronisees: number };
  journees: { ajoutees: number; misesAJour: number };
  erreurs: string[];
  /** Garmin a refusé la clé (401) : la synchro s'est arrêtée. */
  cleRefusee: boolean;
}

/** Ce que la synchro ajoute au dépôt d'import. */
export interface DepotSynchro extends DepotImport {
  /** Parmi ces identifiants Garmin, ceux déjà enregistrés (source « garmin »). */
  idsGarminConnus(ids: string[]): Promise<Set<string>>;
  /** Parmi ces dates, celles qui ont déjà une ligne dans wellness_daily. */
  joursSanteExistants(dates: string[]): Promise<Set<string>>;
  /** Ajoute ou met à jour la journée (seulement les champs fournis). */
  enregistrerSante(date: string, valeurs: ValeursSante): Promise<void>;
}

export interface OptionsSynchro {
  client: ClientGarmin;
  depot: DepotSynchro;
  declencheur: Declencheur;
  maintenant?: () => Date;
}

/** Garmin refuse la clé : on arrête tout. */
export class CleRefusee extends Error {
  constructor() {
    super(MESSAGE_CLE_REFUSEE);
  }
}

/** Erreur 429 : Garmin limite les appels. reessayerApresS vient de Retry-After. */
export class TropDAppels extends Error {
  constructor(readonly reessayerApresS?: number) {
    super(MESSAGE_TROP_D_APPELS);
  }
}

export const MESSAGE_TROP_D_APPELS = "Garmin limite les appels (erreur 429). Réessaie plus tard.";

/** Codes HTTP qui signalent une période refusée (ex. trop ancienne). */
const CODES_PERIODE_REFUSEE = new Set([400, 422]);

function verifierRefus(r: ResultatAppel) {
  if (estRefus(r.statut)) throw new CleRefusee();
  if (r.statut === 429) throw new TropDAppels(r.reessayerApresS);
}

/** « Pas de données » : HTTP 204, ou 200 sans corps. */
export const estReponseVide = (r: ResultatAppel): boolean =>
  r.statut === 204 || (r.statut === 200 && r.corps.type === "vide");

const libelleActivite = (a: ActiviteListe) =>
  `Activité ${dateLocale(a.debut)} ${a.type} (${a.idGarmin})`;

export interface Compteurs {
  activites: { ajoutees: number; doublons: number; dejaSynchronisees: number };
  journees: { ajoutees: number; misesAJour: number };
}

export const compteursVides = (): Compteurs => ({
  activites: { ajoutees: 0, doublons: 0, dejaSynchronisees: 0 },
  journees: { ajoutees: 0, misesAJour: 0 },
});

export interface OptionsPeriode {
  client: ClientGarmin;
  depot: DepotSynchro;
  /** Incrémentés au fil de la synchro. */
  compteurs: Compteurs;
  noterErreur: (message: string) => void;
}

/** Ce que Garmin a refusé pour cette période (HTTP 400 ou 422). */
export interface BilanPeriode {
  activitesRefusees: boolean;
  santeRefusee: boolean;
}

/**
 * Activités (.FIT) et santé d'une période : le cœur commun de la synchro
 * quotidienne et de l'import de l'historique. Lève CleRefusee (401) et
 * TropDAppels (429); toute autre erreur est notée et la synchro continue.
 */
export async function synchroniserPeriode(periode: Periode, options: OptionsPeriode): Promise<BilanPeriode> {
  const { client, depot, compteurs, noterErreur } = options;
  const bilan: BilanPeriode = { activitesRefusees: false, santeRefusee: false };

  /**
   * JSON d'un chemin, ou null si Garmin n'a pas de données (HTTP 204 ou corps
   * vide, sans erreur) ou ne répond pas 200 avec du JSON (erreur notée).
   */
  async function lireJson(chemin: string, libelle: string, siRefus: () => void): Promise<unknown> {
    const r = await client.appeler(chemin);
    verifierRefus(r);
    if (estReponseVide(r)) return null;
    if (r.statut !== 200 || r.corps.type !== "json") {
      if (CODES_PERIODE_REFUSEE.has(r.statut)) siRefus();
      noterErreur(`${libelle} : réponse inattendue de Garmin (HTTP ${r.statut}).`);
      return null;
    }
    return r.corps.valeur;
  }

  const cheminSante = (type: TypeDiagnostic) => cheminsDiagnostic(type, periode)[0] as string;
  const refusActivites = () => (bilan.activitesRefusees = true);
  const refusSante = () => (bilan.santeRefusee = true);

  /** Toutes les pages de la liste d'activités (null si la première est illisible). */
  async function listeComplete(): Promise<ActiviteListe[] | null> {
    const toutes: ActiviteListe[] = [];
    for (let start = 0; ; start += TAILLE_PAGE_ACTIVITES) {
      const json = await lireJson(cheminListeActivites(periode, start), "Liste des activités", refusActivites);
      if (json === null) return start === 0 ? null : toutes;
      toutes.push(...activitesDeLaListe(json));
      if (!Array.isArray(json) || json.length < TAILLE_PAGE_ACTIVITES) return toutes;
    }
  }

  async function synchroniserActivites() {
    const liste = await listeComplete();
    if (liste === null) return;
    const connus = await depot.idsGarminConnus(liste.map((a) => a.idGarmin));

    for (const a of liste) {
      if (connus.has(a.idGarmin)) {
        compteurs.activites.dejaSynchronisees += 1;
        continue;
      }
      const [chemin] = cheminsDiagnostic("fit", periode, a.idGarmin);
      const r = await client.appeler(chemin as string, { fichier: true });
      verifierRefus(r);
      if (r.statut !== 200 || r.corps.type !== "binaire") {
        noterErreur(`${libelleActivite(a)} : fichier .FIT non reçu (HTTP ${r.statut}).`);
        continue;
      }
      let fit: Uint8Array;
      try {
        fit = extraireFit(new Uint8Array(Buffer.from(r.corps.base64, "base64")));
      } catch (e) {
        noterErreur(`${libelleActivite(a)} : ${e instanceof ErreurZip ? e.message : "fichier illisible."}`);
        continue;
      }
      const imp = await importerOctetsFit(fit, depot, {
        source: "garmin",
        idExterne: a.idGarmin,
        typeGarmin: a.type === "inconnu" ? undefined : a.type,
      });
      if (imp.statut === "erreur") noterErreur(`${libelleActivite(a)} : ${imp.message}`);
      else if (imp.statut === "importe") compteurs.activites.ajoutees += 1;
      else compteurs.activites.doublons += 1;
    }
  }

  async function synchroniserSante() {
    const resume = await lireJson(cheminSante("resume"), "Résumé quotidien", refusSante);
    const sommeil = await lireJson(cheminSante("sommeil"), "Sommeil", refusSante);
    const vfc = await lireJson(cheminSante("vfc"), "VFC", refusSante);
    const jours = santeParJour({ resume, sommeil, vfc });
    if (jours.length === 0) return;

    const existants = await depot.joursSanteExistants(jours.map((j) => j.date));
    for (const j of jours) {
      try {
        await depot.enregistrerSante(j.date, j.valeurs);
        if (existants.has(j.date)) compteurs.journees.misesAJour += 1;
        else compteurs.journees.ajoutees += 1;
      } catch (e) {
        console.error("Synchro Garmin : santé", j.date, e);
        noterErreur(`Santé ${j.date} : enregistrement impossible (${expliquerErreur(e)}).`);
      }
    }
  }

  await synchroniserActivites();
  await synchroniserSante();
  return bilan;
}

/** Message court d'une erreur, sans dépasser la longueur gardée. */
export const tronquer = (message: string) => message.slice(0, MAX_LONGUEUR_ERREUR);

export async function synchroniser(options: OptionsSynchro): Promise<ResultatSynchro> {
  const maintenant = options.maintenant ?? (() => new Date());
  const debut = maintenant();
  const periode = troisDerniersJours(dateLocale(debut));
  const compteurs = compteursVides();
  const resultat: ResultatSynchro = {
    debut: debut.toISOString(),
    fin: debut.toISOString(),
    declencheur: options.declencheur,
    periode,
    ...compteurs, // mêmes objets : la synchro les incrémente directement
    erreurs: [],
    cleRefusee: false,
  };
  const noterErreur = (message: string) => {
    if (resultat.erreurs.length < MAX_ERREURS) resultat.erreurs.push(tronquer(message));
  };

  try {
    await synchroniserPeriode(periode, { client: options.client, depot: options.depot, compteurs, noterErreur });
  } catch (e) {
    if (e instanceof CleRefusee || (e instanceof ErreurGarmin && e.message === MESSAGE_CLE_REFUSEE)) {
      resultat.cleRefusee = true;
      resultat.erreurs = [MESSAGE_CLE_REFUSEE, ...resultat.erreurs].slice(0, MAX_ERREURS);
    } else if (e instanceof TropDAppels || e instanceof ErreurGarmin) {
      noterErreur(e.message);
    } else {
      console.error("Synchro Garmin : échec", e);
      noterErreur("Synchro interrompue par une erreur inattendue. Réessaie plus tard.");
    }
  }

  resultat.fin = maintenant().toISOString();
  return resultat;
}
