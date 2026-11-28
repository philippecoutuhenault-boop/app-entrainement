/**
 * Variables d'environnement publiques (visibles dans le navigateur).
 * Les noms sont écrits en entier pour que Next.js puisse les intégrer au build.
 */
export function lireEnvSupabasePublic(): { url: string; clePublique: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const clePublique = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !clePublique) {
    throw new Error(
      "Variables manquantes : NEXT_PUBLIC_SUPABASE_URL et NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (voir .env.example).",
    );
  }
  return { url, clePublique };
}

/** Seul courriel autorisé à se connecter. Lu côté serveur uniquement (pas de NEXT_PUBLIC_). */
export function lireCourrielAutorise(): string | undefined {
  return process.env.ALLOWED_EMAIL;
}
