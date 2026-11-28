import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { estCheminPublic } from "@/lib/auth/chemins";
import { estCourrielAutorise } from "@/lib/auth/courriel";
import { lireCourrielAutorise, lireEnvSupabasePublic } from "@/lib/env";

/**
 * Avant chaque page : rafraîchit la session Supabase et exige d'être connecté
 * avec le courriel autorisé. Seules /login et /auth/confirm sont publiques.
 */
export async function proxy(request: NextRequest) {
  const { url, clePublique } = lireEnvSupabasePublic();
  let reponse = NextResponse.next({ request });

  const supabase = createServerClient(url, clePublique, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(aEcrire, entetes) {
        for (const { name, value } of aEcrire) request.cookies.set(name, value);
        reponse = NextResponse.next({ request });
        for (const { name, value, options } of aEcrire) {
          reponse.cookies.set(name, value, options);
        }
        for (const [cle, valeur] of Object.entries(entetes)) {
          reponse.headers.set(cle, valeur);
        }
      },
    },
  });

  // Ne rien placer entre createServerClient et getClaims : la session s'y rafraîchit.
  const { data } = await supabase.auth.getClaims();
  const courriel = data?.claims?.email;
  const connecte = Boolean(data?.claims);
  const autorise = connecte && estCourrielAutorise(courriel, lireCourrielAutorise());
  const chemin = request.nextUrl.pathname;

  // Redirection qui conserve les cookies de session écrits ci-dessus.
  const rediriger = (cible: string, params: Record<string, string> = {}) => {
    const destination = request.nextUrl.clone();
    destination.pathname = cible;
    destination.search = new URLSearchParams(params).toString();
    const redirection = NextResponse.redirect(destination);
    for (const cookie of reponse.cookies.getAll()) redirection.cookies.set(cookie);
    return redirection;
  };

  if (connecte && !autorise) {
    // Session valide mais courriel non autorisé : on la ferme.
    await supabase.auth.signOut();
    return rediriger("/login", { erreur: "non-autorise" });
  }

  if (!autorise && !estCheminPublic(chemin)) {
    const params: Record<string, string> = {};
    if (chemin !== "/") params.next = chemin + request.nextUrl.search;
    return rediriger("/login", params);
  }

  if (autorise && chemin === "/login") {
    return rediriger("/");
  }

  return reponse;
}

export const config = {
  matcher: [
    // Tout sauf les fichiers statiques et les images.
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
