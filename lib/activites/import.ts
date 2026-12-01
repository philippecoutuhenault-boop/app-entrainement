"use server";

import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { estNomFit, TAILLE_MAX_FIT } from "@/lib/activites/limites";
import { analyserFit, construireImport, type AnalyseFit } from "@/lib/activites/preparation";
import { exigerUtilisateur } from "@/lib/auth/session";
import { dateLocale } from "@/lib/dates";
import { ErreurFit } from "@/lib/fit/decodage";
import { libelleSport, sportDesSeuils } from "@/lib/fit/sport";
import { formaterDistance, formaterDuree, formaterHeure } from "@/lib/format";
import { getZonesAt } from "@/lib/seuils/zones-a-date";
import { creerClientServeur } from "@/lib/supabase/server";

/** Bucket privé des fichiers .FIT bruts (migration 20261201000100_import_fit.sql). */
const BUCKET_FIT = "fichiers-fit";

export interface ResumeImport {
  date: string;
  heure: string;
  sport: string;
  duree: string;
  distance: string;
}

export type ResultatImport =
  | { statut: "importe" | "doublon"; id: string; resume: ResumeImport }
  | { statut: "erreur"; message: string };

function resumeAffiche({ resume: r }: AnalyseFit): ResumeImport {
  return {
    date: dateLocale(r.debut),
    heure: formaterHeure(r.debut),
    sport: libelleSport(r.sport, r.sousSport),
    duree: formaterDuree(r.dureeS),
    distance: formaterDistance(r.distanceM),
  };
}

const erreur = (message: string): ResultatImport => ({ statut: "erreur", message });

/**
 * Importe un fichier .FIT (champ « fichier ») : lecture, doublon (même début à
 * 60 s près, même famille de sport), fichier brut dans Storage, temps en zones
 * avec les zones en vigueur à la date, puis activité + flux en une transaction.
 */
export async function importerFichierFit(formulaire: FormData): Promise<ResultatImport> {
  const utilisateur = await exigerUtilisateur();

  const fichier = formulaire.get("fichier");
  if (!(fichier instanceof File)) return erreur("Aucun fichier reçu.");
  if (!estNomFit(fichier.name)) return erreur("Ce n'est pas un fichier .FIT.");
  if (fichier.size > TAILLE_MAX_FIT) return erreur("Fichier trop gros (4 Mo au maximum).");

  const octets = new Uint8Array(await fichier.arrayBuffer());
  let analyse: AnalyseFit;
  try {
    analyse = analyserFit(octets);
  } catch (e) {
    if (e instanceof ErreurFit) return erreur(e.message);
    console.error("Import .FIT : lecture impossible", e);
    return erreur("Lecture du fichier impossible.");
  }
  const { resume } = analyse;
  const supabase = await creerClientServeur();

  // Doublon déjà en base : rien n'est téléversé.
  const doublon = await supabase.rpc("trouver_doublon", {
    p_debut: resume.debut.toISOString(),
    p_sport: resume.sport,
  });
  if (doublon.error) {
    console.error("Import .FIT : recherche de doublon", doublon.error.code, doublon.error.message);
    return erreur("Vérification des doublons impossible pour le moment. Réessaie.");
  }
  if (typeof doublon.data === "string") {
    return { statut: "doublon", id: doublon.data, resume: resumeAffiche(analyse) };
  }

  const sha = createHash("sha256").update(octets).digest("hex");
  const chemin = `${utilisateur.id}/${sha}.fit`;
  const envoi = await supabase.storage
    .from(BUCKET_FIT)
    .upload(chemin, octets, { contentType: "application/octet-stream", upsert: true });
  if (envoi.error) {
    console.error("Import .FIT : téléversement", envoi.error.message);
    return erreur("Enregistrement du fichier impossible pour le moment. Réessaie.");
  }

  try {
    const sportSeuil = sportDesSeuils(resume.sport);
    const zones = sportSeuil ? await getZonesAt(sportSeuil, resume.debut, supabase) : null;
    const { activite, flux } = construireImport(analyse, {
      idExterne: sha,
      cheminFichier: chemin,
      zonesFc: zones?.zones.fc ?? [],
    });

    const { data, error } = await supabase.rpc("importer_activite", {
      p_activite: activite,
      p_flux: flux,
    });
    if (error) throw new Error(`${error.code} ${error.message}`);
    const r = data as { statut: "importe" | "doublon"; id: string };

    revalidatePath("/activites");
    return { statut: r.statut, id: r.id, resume: resumeAffiche(analyse) };
  } catch (e) {
    console.error("Import .FIT : enregistrement", e);
    await supabase.storage.from(BUCKET_FIT).remove([chemin]);
    return erreur("Enregistrement de l'activité impossible pour le moment. Réessaie.");
  }
}
