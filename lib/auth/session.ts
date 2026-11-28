import "server-only";

import { redirect } from "next/navigation";
import { estCourrielAutorise } from "@/lib/auth/courriel";
import { lireCourrielAutorise } from "@/lib/env";
import { creerClientServeur } from "@/lib/supabase/server";

/**
 * Deuxième vérification, côté page (le proxy fait la première) : l'utilisateur
 * est confirmé auprès de Supabase Auth et son courriel est le courriel autorisé.
 */
export async function exigerUtilisateur(): Promise<{ id: string; courriel: string }> {
  const supabase = await creerClientServeur();
  const { data, error } = await supabase.auth.getUser();
  const utilisateur = data.user;
  if (error || !utilisateur) redirect("/login");
  if (!estCourrielAutorise(utilisateur.email, lireCourrielAutorise())) {
    redirect("/login?erreur=non-autorise");
  }
  return { id: utilisateur.id, courriel: utilisateur.email ?? "" };
}
