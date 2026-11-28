import "server-only";

/** Clé secrète Supabase : contourne la RLS. Serveur seulement, jamais NEXT_PUBLIC_. */
export function lireCleSecreteSupabase(): string {
  const cle = process.env.SUPABASE_SECRET_KEY;
  if (!cle) {
    throw new Error("Variable manquante : SUPABASE_SECRET_KEY (voir .env.example).");
  }
  return cle;
}
