import "server-only";

import { mettreAJourCharge } from "@/lib/charge/recalcul.server";
import { lierApresImport } from "@/lib/liaison/liaison.server";
import { clientGarmin } from "@/lib/garmin/serveur";
import {
  annulerImport,
  avancerImport,
  CHAMP_IMPORT,
  demarrerImport,
  lireEtatImport,
  peutAvancer,
  type EtatImport,
} from "@/lib/garmin/import-historique";
import { creerDepotSynchro, enregistrerMetadonnee, trouverUtilisateur } from "@/lib/garmin/synchro.server";
import { creerClientAdmin } from "@/lib/supabase/admin";
import { creerClientServeur } from "@/lib/supabase/server";

/**
 * Temps de travail d'un appel. Vercel coupe la fonction à 60 s (maxDuration) :
 * on ne commence plus de tranche après 40 s; une tranche dure rarement plus de 15 s.
 */
export const BUDGET_MS = 40_000;

/** Temps en plus pour la charge des activités importées (40 + 10 s < 60 s). */
const BUDGET_CHARGE_MS = 10_000;

/** État de l'import de l'utilisateur connecté, ou null. */
export async function lireImportHistorique(): Promise<EtatImport | null> {
  const supabase = await creerClientServeur();
  const { data } = await supabase.auth.getUser();
  return lireEtatImport(data.user?.app_metadata);
}

async function contexte() {
  const admin = creerClientAdmin();
  const utilisateur = await trouverUtilisateur(admin);
  return { admin, utilisateur, etat: lireEtatImport(utilisateur.app_metadata) };
}

/** Nouvel import depuis dateDebut (remplace l'état précédent). Lève ErreurImport si la date est refusée. */
export async function demarrerImportGarmin(dateDebut: string): Promise<EtatImport> {
  const { admin, utilisateur } = await contexte();
  const etat = demarrerImport(dateDebut, new Date());
  await enregistrerMetadonnee(admin, utilisateur.id, CHAMP_IMPORT, etat);
  return etat;
}

/** Avance l'import en cours dans le budget donné. Rend l'état (null s'il n'y a pas d'import). */
export async function avancerImportGarmin(budgetMs = BUDGET_MS): Promise<EtatImport | null> {
  const debut = Date.now();
  const { admin, utilisateur, etat } = await contexte();
  if (!etat || !peutAvancer(etat, new Date())) return etat;
  const suivant = await avancerImport(etat, {
    client: clientGarmin,
    depot: creerDepotSynchro(admin, utilisateur.id),
    budgetMs,
  });
  await enregistrerMetadonnee(admin, utilisateur.id, CHAMP_IMPORT, suivant);
  // Liaison des activités de la tranche aux séances prévues (les liens existants ne changent pas).
  await lierApresImport(admin, utilisateur.id, "import de l'historique");
  // Charge des activités importées dans le temps qui reste (le reste au prochain appel).
  const reste = budgetMs + BUDGET_CHARGE_MS - (Date.now() - debut);
  if (reste > 2_000) await mettreAJourCharge(admin, utilisateur.id, reste, "import de l'historique");
  return suivant;
}

export async function annulerImportGarmin(): Promise<EtatImport | null> {
  const { admin, utilisateur, etat } = await contexte();
  if (!etat) return null;
  const suivant = annulerImport(etat, new Date());
  await enregistrerMetadonnee(admin, utilisateur.id, CHAMP_IMPORT, suivant);
  return suivant;
}
