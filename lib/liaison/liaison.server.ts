import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { ErreurBase } from "@/lib/activites/erreur-base";
import { bornesUtc, jourActivite } from "@/lib/calendrier/semaines";
import type { SportActivite } from "@/lib/fit/sport";
import { lierAutomatiquement, type ActiviteALier, type SeanceALier } from "@/lib/metrics/liaison";

/** L'API Supabase rend au plus 1000 lignes par requête. */
const PAGE = 1000;
/** Taille des listes d'identifiants passées dans un filtre « in ». */
const LOT_IDS = 200;

const echec = (e: { code?: string; message: string; details?: string | null }) =>
  new ErreurBase(e.code, e.message, e.details ?? undefined);

interface LigneActivite {
  id: string;
  debut: string;
  sport: string;
  duree_s: number;
}

interface LigneSeance {
  id: string;
  date: string;
  ordre: number;
  sport: string;
  duree_prevue_s: number | null;
}

/**
 * Lie automatiquement les activités jamais liées ni déliées aux séances
 * prévues libres (règles dans lib/metrics/liaison.ts). Les liens existants ne
 * changent jamais : la fonction SQL le vérifie encore au moment d'écrire.
 * Fonctionne avec le client de session (RLS) et avec le client admin de la
 * synchro (filtre explicite par utilisateur). Rend le nombre de liens créés.
 */
export async function lierActivitesAuto(client: SupabaseClient, userId: string): Promise<number> {
  // 1. Première séance prévue : rien à lier avant.
  const { data: premiere, error: e1 } = await client
    .from("planned_workouts")
    .select("date")
    .eq("user_id", userId)
    .order("date", { ascending: true })
    .limit(1)
    .maybeSingle<{ date: string }>();
  if (e1) throw echec(e1);
  if (!premiere) return 0;

  // 2. Activités candidates à partir de ce jour (marge d'un jour pour le fuseau).
  const activites: LigneActivite[] = [];
  for (let page = 0; ; page += 1) {
    const { data, error } = await client
      .from("activities")
      .select("id, debut, sport, duree_s")
      .eq("user_id", userId)
      .is("planned_workout_id", null)
      .is("liaison", null)
      .gte("debut", bornesUtc(premiere.date, premiere.date).de)
      .order("debut", { ascending: true })
      .range(page * PAGE, page * PAGE + PAGE - 1)
      .returns<LigneActivite[]>();
    if (error) throw echec(error);
    activites.push(...(data ?? []));
    if ((data ?? []).length < PAGE) break;
  }
  if (activites.length === 0) return 0;

  // 3. Séances des jours de ces activités.
  const jours = activites.map((a) => jourActivite(new Date(a.debut))).sort();
  const debut = jours[0]!;
  const fin = jours[jours.length - 1]!;
  const seances: LigneSeance[] = [];
  for (let page = 0; ; page += 1) {
    const { data, error } = await client
      .from("planned_workouts")
      .select("id, date, ordre, sport, duree_prevue_s")
      .eq("user_id", userId)
      .gte("date", debut)
      .lte("date", fin)
      .order("date", { ascending: true })
      .range(page * PAGE, page * PAGE + PAGE - 1)
      .returns<LigneSeance[]>();
    if (error) throw echec(error);
    seances.push(...(data ?? []));
    if ((data ?? []).length < PAGE) break;
  }
  if (seances.length === 0) return 0;

  // 4. Séances déjà occupées (par une activité de n'importe quel jour).
  const occupees = new Set<string>();
  for (let i = 0; i < seances.length; i += LOT_IDS) {
    const ids = seances.slice(i, i + LOT_IDS).map((s) => s.id);
    const { data, error } = await client
      .from("activities")
      .select("planned_workout_id")
      .eq("user_id", userId)
      .in("planned_workout_id", ids)
      .returns<{ planned_workout_id: string }[]>();
    if (error) throw echec(error);
    for (const l of data ?? []) occupees.add(l.planned_workout_id);
  }

  const liens = lierAutomatiquement(
    activites.map(
      (a): ActiviteALier => ({
        id: a.id,
        debut: new Date(a.debut),
        sport: a.sport as SportActivite,
        dureeS: a.duree_s,
        seanceId: null,
        liaison: null,
      }),
    ),
    seances
      .filter((s) => !occupees.has(s.id))
      .map(
        (s): SeanceALier => ({
          id: s.id,
          date: s.date,
          ordre: s.ordre,
          sport: s.sport as SportActivite,
          dureeS: s.duree_prevue_s,
        }),
      ),
  );
  if (liens.length === 0) return 0;

  const { data, error } = await client.rpc("appliquer_liaisons_auto_pour", {
    p_user_id: userId,
    p_liens: liens.map((l) => ({ activite: l.activiteId, seance: l.seanceId })),
  });
  if (error) throw echec(error);
  return typeof data === "number" ? data : 0;
}

/** Liaison automatique après une synchro ou un import, sans jamais faire échouer l'appelant. */
export async function lierApresImport(client: SupabaseClient, userId: string, contexte: string): Promise<number | null> {
  try {
    return await lierActivitesAuto(client, userId);
  } catch (e) {
    console.error(`Liaison prévu / réalisé (${contexte}) : impossible`, e);
    return null;
  }
}
