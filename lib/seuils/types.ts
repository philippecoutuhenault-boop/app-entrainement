/**
 * Seuils et zones tels qu'enregistrés en base, et conversion depuis les lignes
 * Supabase (snake_case). Sans accès à la base.
 */
import type { NumeroZone, Sport, TypeZone, ValeursSeuil, Zone } from "@/lib/metrics/zones";

export interface SeuilEnregistre extends ValeursSeuil {
  id: string;
  sport: Sport;
  /** AAAA-MM-JJ */
  dateEffet: string;
  source: string | null;
  notes: string | null;
}

export interface ZonesParType {
  fc: Zone[];
  allure: Zone[];
  puissance: Zone[];
}

export interface SeuilAvecZones {
  seuil: SeuilEnregistre;
  zones: ZonesParType;
}

/** Ligne de public.thresholds, avec ses zones si elles sont jointes. */
export interface LigneSeuil {
  id: string;
  sport: string;
  date_effet: string;
  fc_max: number | null;
  lt1_fc: number | null;
  lt2_fc: number | null;
  lt1_allure_kmh: number | string | null;
  lt2_allure_kmh: number | string | null;
  ftp_w: number | null;
  css_s_100m: number | string | null;
  source: string | null;
  notes: string | null;
  zones?: LigneZone[] | null;
}

/** Ligne de public.zones. */
export interface LigneZone {
  type: string;
  numero: number;
  min: number | string | null;
  max: number | string | null;
  estimee: boolean;
}

/** Colonnes lues par l'app (les colonnes numeric peuvent arriver en texte). */
export const COLONNES_SEUIL =
  "id, sport, date_effet, fc_max, lt1_fc, lt2_fc, lt1_allure_kmh, lt2_allure_kmh, ftp_w, css_s_100m, source, notes";
export const COLONNES_ZONE = "type, numero, min, max, estimee";

const nombre = (v: number | string | null): number | null => (v === null ? null : Number(v));

export function versSeuil(l: LigneSeuil): SeuilEnregistre {
  return {
    id: l.id,
    sport: l.sport as Sport,
    dateEffet: l.date_effet,
    fcMax: l.fc_max,
    lt1Fc: l.lt1_fc,
    lt2Fc: l.lt2_fc,
    lt1Kmh: nombre(l.lt1_allure_kmh),
    lt2Kmh: nombre(l.lt2_allure_kmh),
    ftpW: l.ftp_w,
    cssS100m: nombre(l.css_s_100m),
    source: l.source,
    notes: l.notes,
  };
}

export function versZone(l: LigneZone): Zone {
  return {
    type: l.type as TypeZone,
    numero: l.numero as NumeroZone,
    min: nombre(l.min),
    max: nombre(l.max),
    estimee: l.estimee,
  };
}

/** Range les zones par type, de Z1 à Z5. */
export function grouperZones(zones: readonly Zone[]): ZonesParType {
  const tri = (type: TypeZone) =>
    zones.filter((z) => z.type === type).sort((a, b) => a.numero - b.numero);
  return { fc: tri("fc"), allure: tri("allure"), puissance: tri("puissance") };
}

export function versSeuilAvecZones(l: LigneSeuil): SeuilAvecZones {
  return { seuil: versSeuil(l), zones: grouperZones((l.zones ?? []).map(versZone)) };
}
