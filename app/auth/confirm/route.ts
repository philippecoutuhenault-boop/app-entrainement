import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { cheminRetourSur } from "@/lib/auth/chemins";
import { estCourrielAutorise } from "@/lib/auth/courriel";
import { lireCourrielAutorise } from "@/lib/env";
import { creerClientServeur } from "@/lib/supabase/server";

const TYPES_ACCEPTES: readonly EmailOtpType[] = ["email", "magiclink"];

/**
 * Arrivée depuis le lien magique. Deux formats acceptés :
 * - token_hash + type (modèle de courriel personnalisé; marche même si le lien
 *   s'ouvre dans un autre navigateur que celui de la demande);
 * - code (format par défaut de Supabase, PKCE, même navigateur seulement).
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const tokenHash = params.get("token_hash");
  const type = params.get("type") as EmailOtpType | null;
  const code = params.get("code");
  const suite = cheminRetourSur(params.get("next"));

  const versLogin = (erreur: string) =>
    NextResponse.redirect(new URL(`/login?erreur=${erreur}`, request.url));

  const supabase = await creerClientServeur();
  let echec = true;
  if (tokenHash && type && TYPES_ACCEPTES.includes(type)) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    echec = Boolean(error);
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    echec = Boolean(error);
  }
  if (echec) return versLogin("lien");

  const { data } = await supabase.auth.getUser();
  if (!estCourrielAutorise(data.user?.email, lireCourrielAutorise())) {
    await supabase.auth.signOut();
    return versLogin("non-autorise");
  }

  return NextResponse.redirect(new URL(suite, request.url));
}
