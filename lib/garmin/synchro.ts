/**
 * Synchro Garmin : activités (.FIT zippé → même import que 1d) et santé
 * (wellness_daily) des 3 derniers jours. Sans accès direct au réseau ni à la
 * base : le client Garmin et le dépôt sont fournis par l'appelant.
 */
import { importerOctetsFit, type DepotImport } from "@/lib/activites/import-commun";
import { dateLocale } from "@/lib/dates";
import type { ClientGarmin, ResultatAppel } from "@/lib/garmin/client";
import { ErreurGarmin, estRefus, MESSAGE_CLE_REFUSEE } from "@/lib/garmin/erreur";
import { activitesDeLaListe, santeParJour, type ActiviteListe, type ValeursSante } from "@/lib/garmin/lecture";
import { cheminsDiagnostic, troisDerniersJours, type Periode, type TypeDiagnostic } from "@/lib/garmin/points-acces";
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
class CleRefusee extends Error {}

function verifierRefus(r: ResultatAppel) {
  if (estRefus(r.statut)) throw new CleRefusee(MESSAGE_CLE_REFUSEE);
}

const libelleActivite = (a: ActiviteListe) =>
  `Activité ${dateLocale(a.debut)} ${a.type} (${a.idGarmin})`;

export async function synchroniser(options: OptionsSynchro): Promise<ResultatSynchro> {
  const maintenant = options.maintenant ?? (() => new Date());
  const { client, depot } = options;
  const debut = maintenant();
  const periode = troisDerniersJours(dateLocale(debut));
  const resultat: ResultatSynchro = {
    debut: debut.toISOString(),
    fin: debut.toISOString(),
    declencheur: options.declencheur,
    periode,
    activites: { ajoutees: 0, doublons: 0, dejaSynchronisees: 0 },
    journees: { ajoutees: 0, misesAJour: 0 },
    erreurs: [],
    cleRefusee: false,
  };
  const noterErreur = (message: string) => {
    if (resultat.erreurs.length < MAX_ERREURS) resultat.erreurs.push(message.slice(0, MAX_LONGUEUR_ERREUR));
  };

  /** JSON d'un point d'accès, ou null (erreur notée) si Garmin ne répond pas 200 avec du JSON. */
  async function lireJson(type: TypeDiagnostic, libelle: string): Promise<unknown> {
    const [chemin] = cheminsDiagnostic(type, periode);
    const r = await client.appeler(chemin as string);
    verifierRefus(r);
    if (r.statut !== 200 || r.corps.type !== "json") {
      noterErreur(`${libelle} : réponse inattendue de Garmin (HTTP ${r.statut}).`);
      return null;
    }
    return r.corps.valeur;
  }

  async function synchroniserActivites() {
    const json = await lireJson("activites", "Liste des activités");
    if (json === null) return;
    const liste = activitesDeLaListe(json);
    const connus = await depot.idsGarminConnus(liste.map((a) => a.idGarmin));

    for (const a of liste) {
      if (connus.has(a.idGarmin)) {
        resultat.activites.dejaSynchronisees += 1;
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
      const imp = await importerOctetsFit(fit, depot, { source: "garmin", idExterne: a.idGarmin });
      if (imp.statut === "importe") resultat.activites.ajoutees += 1;
      else if (imp.statut === "doublon") resultat.activites.doublons += 1;
      else noterErreur(`${libelleActivite(a)} : ${imp.message}`);
    }
  }

  async function synchroniserSante() {
    const resume = await lireJson("resume", "Résumé quotidien");
    const sommeil = await lireJson("sommeil", "Sommeil");
    const vfc = await lireJson("vfc", "VFC");
    const jours = santeParJour({ resume, sommeil, vfc });
    if (jours.length === 0) return;

    const existants = await depot.joursSanteExistants(jours.map((j) => j.date));
    for (const j of jours) {
      try {
        await depot.enregistrerSante(j.date, j.valeurs);
        if (existants.has(j.date)) resultat.journees.misesAJour += 1;
        else resultat.journees.ajoutees += 1;
      } catch (e) {
        console.error("Synchro Garmin : santé", j.date, e);
        noterErreur(`Santé ${j.date} : enregistrement impossible.`);
      }
    }
  }

  try {
    await synchroniserActivites();
    await synchroniserSante();
  } catch (e) {
    if (e instanceof CleRefusee || (e instanceof ErreurGarmin && e.message === MESSAGE_CLE_REFUSEE)) {
      resultat.cleRefusee = true;
      resultat.erreurs = [MESSAGE_CLE_REFUSEE, ...resultat.erreurs].slice(0, MAX_ERREURS);
    } else if (e instanceof ErreurGarmin) {
      noterErreur(e.message);
    } else {
      console.error("Synchro Garmin : échec", e);
      noterErreur("Synchro interrompue par une erreur inattendue. Réessaie plus tard.");
    }
  }

  resultat.fin = maintenant().toISOString();
  return resultat;
}
