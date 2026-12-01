import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { creerDepotSupabase } from "@/lib/activites/depot-supabase";
import { estCourrielAutorise } from "@/lib/auth/courriel";
import { lireCourrielAutorise } from "@/lib/env";
import { CHAMP_SYNCHRO, lireResultatSynchro } from "@/lib/garmin/etat-synchro";
import { clientGarmin } from "@/lib/garmin/serveur";
import { synchroniser, type Declencheur, type DepotSynchro, type ResultatSynchro } from "@/lib/garmin/synchro";
import { creerClientAdmin } from "@/lib/supabase/admin";
import { creerClientServeur } from "@/lib/supabase/server";

/** Le compte du seul utilisateur (ALLOWED_EMAIL), lu avec la clé secrète. */
async function trouverUtilisateur(admin: SupabaseClient) {
  const courriel = lireCourrielAutorise();
  if (!courriel) throw new Error("Variable manquante : ALLOWED_EMAIL (voir .env.example).");
  const { data, error } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (error) throw new Error(`Lecture des comptes impossible : ${error.message}`);
  const utilisateur = data.users.find((u) => estCourrielAutorise(u.email, courriel));
  if (!utilisateur) throw new Error("Aucun compte Supabase pour ALLOWED_EMAIL.");
  return utilisateur;
}

/** Dépôt de synchro sur Supabase (client admin : la RLS ne s'applique pas, on filtre par utilisateur). */
function creerDepotSynchro(admin: SupabaseClient, userId: string): DepotSynchro {
  return {
    ...creerDepotSupabase(admin, userId),
    async idsGarminConnus(ids) {
      if (ids.length === 0) return new Set();
      const { data, error } = await admin
        .from("activities")
        .select("id_externe")
        .eq("user_id", userId)
        .eq("source", "garmin")
        .in("id_externe", ids);
      if (error) throw new Error(`Lecture des activités impossible : ${error.message}`);
      return new Set((data ?? []).map((l: { id_externe: string }) => l.id_externe));
    },
    async joursSanteExistants(dates) {
      const { data, error } = await admin
        .from("wellness_daily")
        .select("date")
        .eq("user_id", userId)
        .in("date", dates);
      if (error) throw new Error(`Lecture de la santé impossible : ${error.message}`);
      return new Set((data ?? []).map((l: { date: string }) => l.date));
    },
    async enregistrerSante(date, valeurs) {
      // Seuls les champs fournis sont écrits : une valeur déjà connue n'est pas effacée.
      const { error } = await admin
        .from("wellness_daily")
        .upsert({ user_id: userId, date, source: "garmin", ...valeurs }, { onConflict: "user_id,date" });
      if (error) throw new Error(`${error.code} ${error.message}`);
    },
  };
}

/**
 * Lance la synchro Garmin pour le seul utilisateur et garde le résultat dans
 * app_metadata (page « État de la synchro »). Utilisé par Vercel Cron et par
 * le bouton « Synchroniser maintenant ».
 */
export async function lancerSynchroGarmin(declencheur: Declencheur): Promise<ResultatSynchro> {
  const admin = creerClientAdmin();
  const utilisateur = await trouverUtilisateur(admin);
  const resultat = await synchroniser({
    client: clientGarmin,
    depot: creerDepotSynchro(admin, utilisateur.id),
    declencheur,
  });

  const { error } = await admin.auth.admin.updateUserById(utilisateur.id, {
    app_metadata: { ...utilisateur.app_metadata, [CHAMP_SYNCHRO]: resultat },
  });
  if (error) console.error("Synchro Garmin : état non enregistré", error.message);
  return resultat;
}

/** Dernière synchro de l'utilisateur connecté, ou null. */
export async function lireDerniereSynchro(): Promise<ResultatSynchro | null> {
  const supabase = await creerClientServeur();
  const { data } = await supabase.auth.getUser();
  return lireResultatSynchro(data.user?.app_metadata);
}
