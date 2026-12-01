import { NextResponse, type NextRequest } from "next/server";
import { verifierSecretCron } from "@/lib/garmin/secret-cron";
import { lancerSynchroGarmin } from "@/lib/garmin/synchro.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/** Plusieurs .FIT à télécharger : on laisse jusqu'à 60 s. */
export const maxDuration = 60;

/**
 * Synchro Garmin quotidienne, appelée par Vercel Cron (vercel.json) avec
 * « Authorization: Bearer <CRON_SECRET> ». Ne renvoie que des comptes et des
 * messages d'erreur, jamais de données personnelles.
 */
export async function GET(request: NextRequest) {
  const verification = verifierSecretCron(request.headers.get("authorization"), process.env.CRON_SECRET);
  if (verification === "non-configure") {
    console.error("Synchro Garmin : CRON_SECRET n'est pas défini.");
    return NextResponse.json({ erreur: "CRON_SECRET n'est pas configuré." }, { status: 500 });
  }
  if (verification === "refuse") {
    return NextResponse.json({ erreur: "Non autorisé." }, { status: 401 });
  }

  try {
    const r = await lancerSynchroGarmin("cron");
    return NextResponse.json({
      activites: r.activites,
      journees: r.journees,
      erreurs: r.erreurs,
      cleRefusee: r.cleRefusee,
    });
  } catch (e) {
    console.error("Synchro Garmin : échec", e);
    return NextResponse.json({ erreur: "Synchro impossible. Voir les journaux Vercel." }, { status: 500 });
  }
}
