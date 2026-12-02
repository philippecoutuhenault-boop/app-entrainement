import { NextResponse, type NextRequest } from "next/server";
import { verifierSecretCron } from "@/lib/garmin/secret-cron";
import { avancerImportGarmin, BUDGET_MS } from "@/lib/garmin/import-historique.server";
import { lancerSynchroGarmin } from "@/lib/garmin/synchro.server";

/** Plusieurs .FIT à télécharger : on laisse jusqu'à 60 s (runtime Node, dynamique : lit les en-têtes). */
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
    const depart = Date.now();
    const r = await lancerSynchroGarmin("cron");
    // Import de l'historique en cours ou en pause échue : il avance dans le temps qui reste.
    const reste = BUDGET_MS - (Date.now() - depart);
    let importHistorique: string | null = null;
    if (!r.cleRefusee && reste > 5_000) {
      try {
        importHistorique = (await avancerImportGarmin(reste))?.statut ?? null;
      } catch (e) {
        console.error("Import de l'historique Garmin (Cron) : échec", e);
      }
    }
    return NextResponse.json({
      activites: r.activites,
      journees: r.journees,
      erreurs: r.erreurs,
      cleRefusee: r.cleRefusee,
      importHistorique,
    });
  } catch (e) {
    console.error("Synchro Garmin : échec", e);
    return NextResponse.json({ erreur: "Synchro impossible. Voir les journaux Vercel." }, { status: 500 });
  }
}
