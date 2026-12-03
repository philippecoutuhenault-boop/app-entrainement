import "server-only";

import { estMethodeCharge } from "@/lib/charge/affichage";
import { sportDesSeuils, type SousSport, type SportActivite } from "@/lib/fit/sport";
import type { MethodeCharge, SourceCharge } from "@/lib/metrics/charge/methode";
import type { Liaison } from "@/lib/metrics/liaison";
import type { TempsParZone } from "@/lib/metrics/temps-en-zones";
import type { Zone } from "@/lib/metrics/zones";
import { estTypeSeance, type TypeSeance } from "@/lib/theme/palette";
import { getZonesAt } from "@/lib/seuils/zones-a-date";
import { creerClientServeur } from "@/lib/supabase/server";

export interface ActiviteListe {
  id: string;
  debut: Date;
  sport: SportActivite;
  sousSport: SousSport | null;
  dureeS: number;
  distanceM: number | null;
  deniveleM: number | null;
  /** Type de séance (modifiable à la main; null = aucun). */
  type: TypeSeance | null;
}

export interface ActiviteDetail extends ActiviteListe {
  source: string;
  dureeEcouleeS: number | null;
  fcMoy: number | null;
  fcMax: number | null;
  puissanceMoy: number | null;
  puissanceNorm: number | null;
  tempsParZone: TempsParZone | null;
  /** Charge (unité TSS); null = inconnue ou pas encore calculée. */
  charge: number | null;
  /** Méthode de calcul; null = pas encore calculée. */
  methodeCharge: MethodeCharge | null;
  sourceCharge: SourceCharge | null;
  decouplagePct: number | null;
  /** Zones FC du seuil en vigueur à la date de l'activité ([] si aucune) */
  zonesFc: Zone[];
  /** Séance prévue liée, ou null. */
  seanceId: string | null;
  /** null = jamais liée ni déliée. */
  liaison: Liaison | null;
}

interface Ligne {
  id: string;
  debut: string;
  sport: string;
  sous_sport: string | null;
  duree_s: number;
  distance_m: number | string | null;
  denivele_pos_m: number | string | null;
  type: string | null;
}

interface LigneDetail extends Ligne {
  source: string;
  duree_ecoulee_s: number | null;
  fc_moy: number | null;
  fc_max: number | null;
  puissance_moy: number | null;
  puissance_norm: number | null;
  temps_par_zone: TempsParZone | null;
  charge: number | string | null;
  methode_charge: string | null;
  charge_source: string | null;
  decouplage_pct: number | string | null;
  planned_workout_id: string | null;
  liaison: string | null;
}

const COLONNES = "id, debut, sport, sous_sport, duree_s, distance_m, denivele_pos_m, type";
const COLONNES_DETAIL = `${COLONNES}, source, duree_ecoulee_s, fc_moy, fc_max, puissance_moy, puissance_norm, temps_par_zone, charge, methode_charge, charge_source, decouplage_pct, planned_workout_id, liaison`;

const nombre = (v: number | string | null) => (v === null ? null : Number(v));

function versListe(l: Ligne): ActiviteListe {
  return {
    id: l.id,
    debut: new Date(l.debut),
    sport: l.sport as SportActivite,
    sousSport: l.sous_sport as SousSport | null,
    dureeS: l.duree_s,
    distanceM: nombre(l.distance_m),
    deniveleM: nombre(l.denivele_pos_m),
    type: estTypeSeance(l.type) ? l.type : null,
  };
}

/** Activités de l'utilisateur connecté, la plus récente en premier. */
export async function lireActivites(limite = 500): Promise<ActiviteListe[]> {
  const supabase = await creerClientServeur();
  const { data, error } = await supabase
    .from("activities")
    .select(COLONNES)
    .order("debut", { ascending: false })
    .limit(limite)
    .returns<Ligne[]>();
  if (error) throw new Error(`Lecture des activités impossible : ${error.message}`);
  return (data ?? []).map(versListe);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Une activité avec ses zones FC à sa date, ou null si introuvable. */
export async function lireActivite(id: string): Promise<ActiviteDetail | null> {
  if (!UUID.test(id)) return null;
  const supabase = await creerClientServeur();
  const { data, error } = await supabase
    .from("activities")
    .select(COLONNES_DETAIL)
    .eq("id", id)
    .maybeSingle<LigneDetail>();
  if (error) throw new Error(`Lecture de l'activité impossible : ${error.message}`);
  if (!data) return null;

  const base = versListe(data);
  const sportSeuil = sportDesSeuils(base.sport);
  const zones = sportSeuil ? await getZonesAt(sportSeuil, base.debut, supabase) : null;

  return {
    ...base,
    source: data.source,
    dureeEcouleeS: data.duree_ecoulee_s,
    fcMoy: data.fc_moy,
    fcMax: data.fc_max,
    puissanceMoy: data.puissance_moy,
    puissanceNorm: data.puissance_norm,
    tempsParZone: data.temps_par_zone,
    charge: nombre(data.charge),
    methodeCharge: estMethodeCharge(data.methode_charge) ? data.methode_charge : null,
    sourceCharge: data.charge_source === "flux" || data.charge_source === "resume" ? data.charge_source : null,
    decouplagePct: nombre(data.decouplage_pct),
    zonesFc: zones?.zones.fc ?? [],
    seanceId: data.planned_workout_id,
    liaison: data.liaison === "auto" || data.liaison === "manuel" ? data.liaison : null,
  };
}
