import "server-only";

import { ajouterJours } from "@/lib/dates";
import type { SportActivite } from "@/lib/fit/sport";
import type { ActiviteStat } from "@/lib/metrics/statistiques";
import type { TempsParZone } from "@/lib/metrics/temps-en-zones";
import { creerClientServeur } from "@/lib/supabase/server";

interface Ligne {
  debut: string;
  sport: string;
  duree_s: number;
  distance_m: number | string | null;
  denivele_pos_m: number | string | null;
  temps_par_zone: TempsParZone | null;
}

const PAGE = 1000;
const nombre = (v: number | string | null) => (v === null ? null : Number(v));

/**
 * Activités de l'utilisateur connecté depuis ce jour (AAAA-MM-JJ, Toronto), ou
 * toutes si debut est null. Lues par pages de 1000 (limite de l'API Supabase).
 * Un jour de marge : le classement exact par jour de Toronto se fait dans agreger.
 */
export async function lireActivitesStat(debut: string | null): Promise<ActiviteStat[]> {
  const supabase = await creerClientServeur();
  const resultat: ActiviteStat[] = [];
  for (let page = 0; ; page += 1) {
    let requete = supabase
      .from("activities")
      .select("debut, sport, duree_s, distance_m, denivele_pos_m, temps_par_zone")
      .order("debut", { ascending: true })
      .range(page * PAGE, page * PAGE + PAGE - 1);
    if (debut) requete = requete.gte("debut", `${ajouterJours(debut, -1)}T00:00:00Z`);
    const { data, error } = await requete.returns<Ligne[]>();
    if (error) throw new Error(`Lecture des activités impossible : ${error.message}`);
    for (const l of data ?? []) {
      resultat.push({
        debut: new Date(l.debut),
        sport: l.sport as SportActivite,
        dureeS: l.duree_s,
        distanceM: nombre(l.distance_m),
        deniveleM: nombre(l.denivele_pos_m),
        tempsParZone: l.temps_par_zone,
      });
    }
    if (!data || data.length < PAGE) return resultat;
  }
}
