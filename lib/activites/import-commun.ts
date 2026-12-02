/**
 * Cœur de l'import d'un .FIT, commun à l'import manuel (1d) et à la synchro
 * Garmin (1e) : lecture, doublon (même début à 60 s près, même famille de
 * sport), fichier brut dans Storage, temps en zones avec les zones en vigueur
 * à la date, puis activité + flux en une transaction.
 * L'accès à la base passe par un DepotImport (session ou clé secrète).
 */
import { createHash } from "node:crypto";
import { expliquerErreur } from "@/lib/activites/erreur-base";
import { analyserFit, construireImport, type ActiviteAImporter, type AnalyseFit } from "@/lib/activites/preparation";
import { ErreurFit } from "@/lib/fit/decodage";
import type { FluxEncode } from "@/lib/fit/flux";
import { sportDepuisGarmin, sportDesSeuils } from "@/lib/fit/sport";
import type { Sport, Zone } from "@/lib/metrics/zones";

/** Accès à la base et à Storage pour un utilisateur. */
export interface DepotImport {
  userId: string;
  /** Activité qui commence à 60 s près dans la même famille de sport, ou null. */
  trouverDoublon(debut: Date, sport: string): Promise<string | null>;
  televerser(chemin: string, octets: Uint8Array): Promise<void>;
  supprimerFichier(chemin: string): Promise<void>;
  /** Zones FC en vigueur pour le sport à la date (liste vide si aucun seuil). */
  zonesFc(sport: Sport, debut: Date): Promise<readonly Zone[]>;
  /** Import en une transaction (le doublon y est revérifié sous verrou). */
  importer(activite: ActiviteAImporter, flux: FluxEncode): Promise<{ statut: "importe" | "doublon"; id: string }>;
}

export interface OptionsImport {
  source: ActiviteAImporter["source"];
  /** Identifiant externe (ex. id d'activité Garmin). Par défaut : sha-256 du fichier. */
  idExterne?: string;
  /**
   * Type d'activité Garmin (ex. « virtual_ride »). S'il est reconnu, il a
   * priorité sur le sport du .FIT (il reflète une correction faite dans
   * Garmin Connect); il est gardé comme nom d'origine dans tous les cas.
   */
  typeGarmin?: string;
}

/** Applique le type d'activité Garmin au résumé du .FIT. */
export function appliquerTypeGarmin(analyse: AnalyseFit, typeGarmin?: string): AnalyseFit {
  if (!typeGarmin) return analyse;
  const garmin = sportDepuisGarmin(typeGarmin);
  return {
    ...analyse,
    resume: { ...analyse.resume, ...(garmin ?? {}), sportOrigine: typeGarmin },
  };
}

export type ResultatImportFit =
  | { statut: "importe" | "doublon"; id: string; analyse: AnalyseFit }
  | { statut: "erreur"; message: string };

const erreur = (message: string): ResultatImportFit => ({ statut: "erreur", message });

export async function importerOctetsFit(
  octets: Uint8Array,
  depot: DepotImport,
  options: OptionsImport,
): Promise<ResultatImportFit> {
  let analyse: AnalyseFit;
  try {
    analyse = appliquerTypeGarmin(analyserFit(octets), options.typeGarmin);
  } catch (e) {
    if (e instanceof ErreurFit) return erreur(e.message);
    console.error("Import .FIT : lecture impossible", e);
    return erreur("Lecture du fichier impossible.");
  }
  const { resume } = analyse;

  // Doublon déjà en base : rien n'est téléversé.
  let doublon: string | null;
  try {
    doublon = await depot.trouverDoublon(resume.debut, resume.sport);
  } catch (e) {
    console.error("Import .FIT : recherche de doublon", e);
    return erreur(`Vérification des doublons impossible : ${expliquerErreur(e)}.`);
  }
  if (doublon) return { statut: "doublon", id: doublon, analyse };

  const sha = createHash("sha256").update(octets).digest("hex");
  const chemin = `${depot.userId}/${sha}.fit`;
  try {
    await depot.televerser(chemin, octets);
  } catch (e) {
    console.error("Import .FIT : téléversement", e);
    return erreur(`Enregistrement du fichier .FIT impossible : ${expliquerErreur(e)}.`);
  }

  try {
    const sportSeuil = sportDesSeuils(resume.sport);
    const zonesFc = sportSeuil ? await depot.zonesFc(sportSeuil, resume.debut) : [];
    const { activite, flux } = construireImport(analyse, {
      source: options.source,
      idExterne: options.idExterne ?? sha,
      cheminFichier: chemin,
      zonesFc,
    });
    const r = await depot.importer(activite, flux);
    // Doublon apparu entre-temps : le fichier peut rester (même contenu, même chemin).
    return { statut: r.statut, id: r.id, analyse };
  } catch (e) {
    console.error("Import .FIT : enregistrement", e);
    await depot.supprimerFichier(chemin).catch(() => undefined);
    return erreur(`Enregistrement de l'activité refusé : ${expliquerErreur(e)}.`);
  }
}
