import "server-only";

import { createClient } from "@supabase/supabase-js";
import { lireEnvSupabasePublic } from "@/lib/env";
import { lireCleSecreteSupabase } from "@/lib/env.server";

/**
 * Client Supabase avec la clé secrète : contourne la RLS. Réservé aux tâches
 * serveur sans session (synchro Garmin par Vercel Cron, sous-étape 1e).
 * Ne jamais l'utiliser pour répondre directement à une requête du navigateur.
 */
export function creerClientAdmin() {
  const { url } = lireEnvSupabasePublic();
  return createClient(url, lireCleSecreteSupabase(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
