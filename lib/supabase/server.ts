import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { lireEnvSupabasePublic } from "@/lib/env";

/**
 * Client Supabase côté serveur, lié à la session de l'utilisateur (cookies).
 * Soumis à la RLS : ne voit que les lignes de l'utilisateur connecté.
 */
export async function creerClientServeur() {
  const { url, clePublique } = lireEnvSupabasePublic();
  const magasin = await cookies();

  return createServerClient(url, clePublique, {
    cookies: {
      getAll() {
        return magasin.getAll();
      },
      setAll(aEcrire) {
        try {
          for (const { name, value, options } of aEcrire) {
            magasin.set(name, value, options);
          }
        } catch {
          // Appelé depuis un composant serveur, où les cookies sont en lecture
          // seule : le proxy rafraîchit déjà la session à chaque requête.
        }
      },
    },
  });
}
