import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { creerDepotSupabase } from "@/lib/activites/depot-supabase";
import { ErreurBase } from "@/lib/activites/erreur-base";
import { mettreAJourCharge } from "@/lib/charge/recalcul.server";
import { lierApresImport } from "@/lib/liaison/liaison.server";
import { estCourrielAutorise } from "@/lib/auth/courriel";
import { lireCourrielAutorise } from "@/lib/env";
import { CHAMP_SYNCHRO, lireResultatSynchro } from "@/lib/garmin/etat-synchro";
import { clientGarmin } from "@/lib/garmin/serveur";
import { synchroniser, type Declencheur, type DepotSynchro, type ResultatSynchro } from "@/lib/garmin/synchro";
import { creerClientAdmin } from "@/lib/supabase/admin";
import { creerClientServeur } from "@/lib/supabase/server";

/** Le compte du seul utilisateur (ALLOWED_EMAIL), lu avec la clé secrète. */
export async function trouverUtilisateur(admin: SupabaseClient) {
  const courriel = lireCourrielAutorise();
  if (!courriel) throw new Error("Variable manquante : ALLOWED_EMAIL (voir .env.example).");
  const { data, error } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (error) throw new Error(`Lecture des comptes impossible : ${error.message}`);
  const utilisateur = data.users.find((u) => estCourrielAutorise(u.email, courriel));
  if (!utilisateur) throw new Error("Aucun compte Supabase pour ALLOWED_EMAIL.");
  return utilisateur;
}

/** Dépôt de synchro sur Supabase (client admin : la RLS ne s'applique pas, on filtre par utilisateur). */
export function creerDepotSynchro(admin: SupabaseClient, userId: string): DepotSynchro {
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
      if (error) throw new ErreurBase(error.code, error.message, error.details);
    },
  };
}

/**
 * Écrit un champ de app_metadata en relisant le compte juste avant, pour ne pas
 * effacer un champ écrit entre-temps (synchro et import de l'historique).
 */
export async function enregistrerMetadonnee(admin: SupabaseClient, userId: string, champ: string, valeur: unknown) {
  const { data, error: lecture } = await admin.auth.admin.getUserById(userId);
  if (lecture) {
    console.error("Garmin : compte illisible, état non enregistré", lecture.message);
    return;
  }
  const { error } = await admin.auth.admin.updateUserById(userId, {
    app_metadata: { ...data.user.app_metadata, [champ]: valeur },
  });
  if (error) console.error(`Garmin : ${champ} non enregistré`, error.message);
}

/** Temps laissé au calcul de la charge après la synchro (le reste attend la synchro suivante). */
const BUDGET_CHARGE_SYNCHRO_MS = 15_000;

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

  // Liaison aux séances prévues, puis charge des nouvelles activités et daily_metrics
  // (n'échouent jamais la synchro). daily_metrics est toujours prolongée jusqu'à
  // aujourd'hui, même sans nouvelle activité : forme, fatigue et fraîcheur
  // restent à jour chaque matin (charge 0 les jours de repos).
  await lierApresImport(admin, utilisateur.id, "synchro");
  await mettreAJourCharge(admin, utilisateur.id, BUDGET_CHARGE_SYNCHRO_MS, "synchro", { reconstruire: true });
  await enregistrerMetadonnee(admin, utilisateur.id, CHAMP_SYNCHRO, resultat);
  return resultat;
}

/** Dernière synchro de l'utilisateur connecté, ou null. */
export async function lireDerniereSynchro(): Promise<ResultatSynchro | null> {
  const supabase = await creerClientServeur();
  const { data } = await supabase.auth.getUser();
  return lireResultatSynchro(data.user?.app_metadata);
}
