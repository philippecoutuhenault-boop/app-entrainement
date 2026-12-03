"use server";

import { revalidatePath } from "next/cache";
import { creerDepotSupabase } from "@/lib/activites/depot-supabase";
import { importerOctetsFit } from "@/lib/activites/import-commun";
import { estNomFit, TAILLE_MAX_FIT } from "@/lib/activites/limites";
import type { AnalyseFit } from "@/lib/activites/preparation";
import { exigerUtilisateur } from "@/lib/auth/session";
import { mettreAJourCharge } from "@/lib/charge/recalcul.server";
import { lierApresImport } from "@/lib/liaison/liaison.server";
import { dateLocale } from "@/lib/dates";
import { libelleSport } from "@/lib/fit/sport";
import { formaterDistance, formaterDuree, formaterHeure } from "@/lib/format";
import { creerClientServeur } from "@/lib/supabase/server";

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
 * Importe un fichier .FIT (champ « fichier ») avec le même cœur que la synchro
 * Garmin (lib/activites/import-commun.ts) : doublon à 60 s près, fichier brut
 * dans Storage, temps en zones, activité + flux en une transaction.
 */
export async function importerFichierFit(formulaire: FormData): Promise<ResultatImport> {
  const utilisateur = await exigerUtilisateur();

  const fichier = formulaire.get("fichier");
  if (!(fichier instanceof File)) return erreur("Aucun fichier reçu.");
  if (!estNomFit(fichier.name)) return erreur("Ce n'est pas un fichier .FIT.");
  if (fichier.size > TAILLE_MAX_FIT) return erreur("Fichier trop gros (4 Mo au maximum).");

  const octets = new Uint8Array(await fichier.arrayBuffer());
  const client = await creerClientServeur();
  const depot = creerDepotSupabase(client, utilisateur.id);
  const r = await importerOctetsFit(octets, depot, { source: "fit" });
  if (r.statut === "erreur") return r;
  if (r.statut === "importe") {
    await lierApresImport(client, utilisateur.id, "import .FIT");
    await mettreAJourCharge(client, utilisateur.id, 10_000, "import .FIT");
  }

  revalidatePath("/activites");
  revalidatePath("/calendrier");
  return { statut: r.statut, id: r.id, resume: resumeAffiche(r.analyse) };
}
