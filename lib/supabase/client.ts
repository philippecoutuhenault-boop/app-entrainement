"use client";

import { createBrowserClient } from "@supabase/ssr";
import { lireEnvSupabasePublic } from "@/lib/env";

/** Client Supabase du navigateur (clé publishable, soumis à la RLS). */
export function creerClientNavigateur() {
  const { url, clePublique } = lireEnvSupabasePublic();
  return createBrowserClient(url, clePublique);
}
