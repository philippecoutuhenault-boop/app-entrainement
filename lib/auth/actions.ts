"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cheminRetourSur } from "@/lib/auth/chemins";
import { estCourrielAutorise, normaliserCourriel } from "@/lib/auth/courriel";
import { lireCourrielAutorise } from "@/lib/env";
import { creerClientServeur } from "@/lib/supabase/server";

export type EtatConnexion =
  | { statut: "initial" }
  | { statut: "envoye" }
  | { statut: "erreur"; message: string };

const MESSAGE_ENVOI_IMPOSSIBLE =
  "Envoi du lien impossible pour le moment. Réessaie dans quelques minutes.";

/** Origine du site (production, aperçu Vercel ou localhost) pour le lien du courriel. */
async function origineDuSite(): Promise<string> {
  const h = await headers();
  const hote = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const protocole =
    h.get("x-forwarded-proto") ?? (hote.startsWith("localhost") ? "http" : "https");
  return `${protocole}://${hote}`;
}

/**
 * Envoie un lien magique, seulement au courriel autorisé (ALLOWED_EMAIL) et
 * seulement s'il a déjà un compte (shouldCreateUser: false). La réponse est la
 * même que le courriel soit autorisé ou non.
 */
export async function envoyerLienMagique(
  _etat: EtatConnexion,
  formulaire: FormData,
): Promise<EtatConnexion> {
  const courriel = normaliserCourriel(String(formulaire.get("courriel") ?? ""));
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(courriel)) {
    return { statut: "erreur", message: "Entre une adresse courriel valide." };
  }

  if (!estCourrielAutorise(courriel, lireCourrielAutorise())) {
    return { statut: "envoye" };
  }

  const suite = cheminRetourSur(String(formulaire.get("next") ?? ""));
  // Toujours un paramètre : le modèle de courriel ajoute « &token_hash=…&type=email »
  // à {{ .RedirectTo }}, ce qui marche en production, en aperçu et en local.
  const retour = new URL("/auth/confirm", await origineDuSite());
  retour.searchParams.set("next", suite);

  const supabase = await creerClientServeur();
  const { error } = await supabase.auth.signInWithOtp({
    email: courriel,
    options: { shouldCreateUser: false, emailRedirectTo: retour.toString() },
  });
  if (error) {
    console.error("Lien magique : échec de l'envoi", error.status, error.code);
    return { statut: "erreur", message: MESSAGE_ENVOI_IMPOSSIBLE };
  }
  return { statut: "envoye" };
}

/** Ferme la session et revient à la page de connexion. */
export async function seDeconnecter(): Promise<void> {
  const supabase = await creerClientServeur();
  await supabase.auth.signOut();
  redirect("/login");
}
