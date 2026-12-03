import { NextResponse, type NextRequest } from "next/server";
import { exigerUtilisateur } from "@/lib/auth/session";
import { aujourdhui } from "@/lib/dates";
import { estTableExport, nomFichier, versCsv, type TableExport } from "@/lib/export/csv";
import { creerClientServeur } from "@/lib/supabase/server";

/** Ordre de lecture stable (pagination) et lisible dans le fichier. */
const ORDRE: Record<TableExport, string[]> = {
  activities: ["debut", "id"],
  planned_workouts: ["date", "ordre", "id"],
  workout_templates: ["nom", "id"],
  wellness_daily: ["date", "id"],
  daily_metrics: ["date", "sport"],
  thresholds: ["sport", "date_effet", "id"],
  zones: ["threshold_id", "type", "numero", "id"],
  races: ["date", "id"],
};

const PAGE = 1000;

/**
 * Télécharge une table en CSV. Session obligatoire (proxy + exigerUtilisateur);
 * la lecture passe par la RLS : seules les lignes de l'utilisateur connecté.
 */
export async function GET(_request: NextRequest, { params }: RouteContext<"/api/export/[table]">) {
  const { table } = await params;
  if (!estTableExport(table)) return NextResponse.json({ erreur: "Table inconnue." }, { status: 404 });
  await exigerUtilisateur();

  const supabase = await creerClientServeur();
  const lignes: Record<string, unknown>[] = [];
  for (let page = 0; ; page += 1) {
    let requete = supabase.from(table).select("*");
    for (const colonne of ORDRE[table]) requete = requete.order(colonne, { ascending: true });
    const { data, error } = await requete.range(page * PAGE, page * PAGE + PAGE - 1);
    if (error) {
      console.error(`Export ${table} : échec`, error.message);
      return NextResponse.json({ erreur: "Export impossible pour le moment." }, { status: 500 });
    }
    lignes.push(...((data ?? []) as Record<string, unknown>[]));
    if (!data || data.length < PAGE) break;
  }

  return new NextResponse(versCsv(lignes), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${nomFichier(table, aujourdhui())}"`,
      "Cache-Control": "no-store",
    },
  });
}
