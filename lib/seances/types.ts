/**
 * Séances prévues, séances types et activités du calendrier : types, conversion
 * des lignes Supabase et validation des données de l'éditeur. Pur.
 */
import { estMethodeCharge } from "@/lib/charge/affichage";
import { estDateValide } from "@/lib/dates";
import { SOUS_SPORTS, SPORTS_ACTIVITE, type SousSport, type SportActivite } from "@/lib/fit/sport";
import type { MethodeCharge } from "@/lib/metrics/charge/methode";
import { lireStructure, type Structure } from "@/lib/seances/structure";
import { estTypeSeance, type TypeSeance } from "@/lib/theme/palette";

interface Commun {
  id: string;
  sport: SportActivite;
  sousSport: SousSport | null;
  type: TypeSeance | null;
  structure: Structure | null;
  dureeS: number | null;
  distanceM: number | null;
  deniveleM: number | null;
  notes: string | null;
}

export interface SeancePrevue extends Commun {
  date: string;
  ordre: number;
  titre: string;
  templateId: string | null;
}

export interface ModeleSeance extends Commun {
  nom: string;
  tags: string[];
}

export interface ActiviteCalendrier {
  id: string;
  debut: Date;
  sport: SportActivite;
  sousSport: SousSport | null;
  type: TypeSeance | null;
  dureeS: number;
  distanceM: number | null;
  deniveleM: number | null;
  /** null = inconnue ou pas encore calculée. */
  charge: number | null;
  /** null = pas encore calculée. */
  methodeCharge: MethodeCharge | null;
  /** Séance prévue liée, ou null. */
  seanceId: string | null;
}

/* ---------- Lignes Supabase ---------- */

type Num = number | string | null;
const nombre = (v: Num) => (v === null ? null : Number(v));

export interface LigneSeancePrevue {
  id: string;
  date: string;
  ordre: number;
  titre: string;
  sport: string;
  sous_sport: string | null;
  type: string | null;
  template_id: string | null;
  structure: unknown;
  duree_prevue_s: number | null;
  distance_prevue_m: Num;
  denivele_prevu_m: Num;
  notes: string | null;
}

export interface LigneModele {
  id: string;
  nom: string;
  sport: string;
  sous_sport: string | null;
  type: string | null;
  structure: unknown;
  duree_s: number | null;
  distance_m: Num;
  denivele_pos_m: Num;
  notes: string | null;
  tags: string[] | null;
}

export interface LigneActiviteCalendrier {
  id: string;
  debut: string;
  sport: string;
  sous_sport: string | null;
  type: string | null;
  duree_s: number;
  distance_m: Num;
  denivele_pos_m: Num;
  charge: Num;
  methode_charge: string | null;
  planned_workout_id: string | null;
}

export const COLONNES_SEANCE =
  "id, date, ordre, titre, sport, sous_sport, type, template_id, structure, duree_prevue_s, distance_prevue_m, denivele_prevu_m, notes";
export const COLONNES_MODELE =
  "id, nom, sport, sous_sport, type, structure, duree_s, distance_m, denivele_pos_m, notes, tags";
export const COLONNES_ACTIVITE_CALENDRIER =
  "id, debut, sport, sous_sport, type, duree_s, distance_m, denivele_pos_m, charge, methode_charge, planned_workout_id";

const typeOuNull = (v: string | null) => (estTypeSeance(v) ? v : null);

export function versSeancePrevue(l: LigneSeancePrevue): SeancePrevue {
  return {
    id: l.id,
    date: l.date,
    ordre: l.ordre,
    titre: l.titre,
    sport: l.sport as SportActivite,
    sousSport: l.sous_sport as SousSport | null,
    type: typeOuNull(l.type),
    templateId: l.template_id,
    structure: lireStructure(l.structure),
    dureeS: l.duree_prevue_s,
    distanceM: nombre(l.distance_prevue_m),
    deniveleM: nombre(l.denivele_prevu_m),
    notes: l.notes,
  };
}

export function versModele(l: LigneModele): ModeleSeance {
  return {
    id: l.id,
    nom: l.nom,
    sport: l.sport as SportActivite,
    sousSport: l.sous_sport as SousSport | null,
    type: typeOuNull(l.type),
    structure: lireStructure(l.structure),
    dureeS: l.duree_s,
    distanceM: nombre(l.distance_m),
    deniveleM: nombre(l.denivele_pos_m),
    notes: l.notes,
    tags: l.tags ?? [],
  };
}

export function versActiviteCalendrier(l: LigneActiviteCalendrier): ActiviteCalendrier {
  return {
    id: l.id,
    debut: new Date(l.debut),
    sport: l.sport as SportActivite,
    sousSport: l.sous_sport as SousSport | null,
    type: typeOuNull(l.type),
    dureeS: l.duree_s,
    distanceM: nombre(l.distance_m),
    deniveleM: nombre(l.denivele_pos_m),
    charge: nombre(l.charge),
    methodeCharge: estMethodeCharge(l.methode_charge) ? l.methode_charge : null,
    seanceId: l.planned_workout_id,
  };
}

/* ---------- Données de l'éditeur ---------- */

/** Ce que l'éditeur envoie (séance prévue ou séance type). */
export interface DonneesSeance {
  titre: string;
  sport: SportActivite;
  sousSport: SousSport | null;
  type: TypeSeance | null;
  /** Séance prévue seulement. */
  date: string | null;
  /** Séance type seulement. */
  tags: string[];
  notes: string | null;
  structure: Structure;
  /** Séance simple : valeurs saisies (ignorées si la structure a des étapes). */
  dureeS: number | null;
  distanceM: number | null;
  deniveleM: number | null;
}

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const objet = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

function nombreOuNull(v: unknown, max: number): number | null | undefined {
  if (v === null || v === undefined || v === "") return null;
  return typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= max ? v : undefined;
}

/** Étiquettes nettoyées : minuscules, sans doublon, 20 au plus. */
export function nettoyerTags(tags: readonly string[]): string[] {
  const vues = new Set<string>();
  for (const t of tags) {
    const n = t.trim().toLowerCase().slice(0, 40);
    if (n) vues.add(n);
  }
  return [...vues].slice(0, 20);
}

/**
 * Valide les données de l'éditeur. mode « prevue » : la date est obligatoire;
 * « modele » : la date est ignorée. Renvoie les données propres ou un message.
 */
export function validerDonneesSeance(
  v: unknown,
  mode: "prevue" | "modele",
): { ok: true; donnees: DonneesSeance } | { ok: false; message: string } {
  if (!objet(v)) return { ok: false, message: "Données invalides." };
  const titre = typeof v.titre === "string" ? v.titre.trim() : "";
  if (!titre || titre.length > 200) return { ok: false, message: "Le titre est obligatoire (200 caractères au plus)." };
  if (!(SPORTS_ACTIVITE as readonly unknown[]).includes(v.sport)) return { ok: false, message: "Sport invalide." };
  const sousSport = v.sousSport ?? null;
  if (sousSport !== null && !(SOUS_SPORTS as readonly unknown[]).includes(sousSport)) {
    return { ok: false, message: "Sous-sport invalide." };
  }
  const type = v.type ?? null;
  if (type !== null && !estTypeSeance(type)) return { ok: false, message: "Type de séance invalide." };
  const date = typeof v.date === "string" ? v.date : null;
  if (mode === "prevue" && (!date || !estDateValide(date))) return { ok: false, message: "Date invalide (AAAA-MM-JJ)." };
  const structure = lireStructure(v.structure);
  if (!structure) return { ok: false, message: "Étapes invalides : vérifie les durées, distances et cibles." };
  const notes = typeof v.notes === "string" && v.notes.trim() ? v.notes.trim() : null;
  if (notes && notes.length > 5000) return { ok: false, message: "Notes trop longues (5000 caractères au plus)." };
  const dureeS = nombreOuNull(v.dureeS, 24 * 3600);
  const distanceM = nombreOuNull(v.distanceM, 500_000);
  const deniveleM = nombreOuNull(v.deniveleM, 20_000);
  if (dureeS === undefined || distanceM === undefined || deniveleM === undefined) {
    return { ok: false, message: "Durée, distance ou D+ invalide." };
  }
  const tags = Array.isArray(v.tags) ? nettoyerTags(v.tags.filter((t): t is string => typeof t === "string")) : [];
  return {
    ok: true,
    donnees: {
      titre,
      sport: v.sport as SportActivite,
      sousSport: sousSport as SousSport | null,
      type: type as TypeSeance | null,
      date: mode === "prevue" ? date : null,
      tags: mode === "modele" ? tags : [],
      notes,
      structure,
      dureeS: dureeS === null ? null : Math.round(dureeS),
      distanceM,
      deniveleM,
    },
  };
}

/** Étiquettes de toute la bibliothèque, triées. */
export function toutesLesEtiquettes(modeles: readonly Pick<ModeleSeance, "tags">[]): string[] {
  return [...new Set(modeles.flatMap((m) => m.tags))].sort((a, b) => a.localeCompare(b, "fr-CA"));
}

/** Prochain ordre libre dans une journée (la séance ajoutée va en dernier). */
export function ordreSuivant(seances: readonly Pick<SeancePrevue, "date" | "ordre">[], date: string): number {
  const ordres = seances.filter((s) => s.date === date).map((s) => s.ordre);
  return ordres.length ? Math.max(...ordres) + 1 : 0;
}

/** Données de l'éditeur à partir d'une séance prévue. */
export function donneesDeSeance(s: SeancePrevue): DonneesSeance {
  return {
    titre: s.titre,
    sport: s.sport,
    sousSport: s.sousSport,
    type: s.type,
    date: s.date,
    tags: [],
    notes: s.notes,
    structure: s.structure ?? { version: 1, elements: [], cible: null },
    dureeS: s.dureeS,
    distanceM: s.distanceM,
    deniveleM: s.deniveleM,
  };
}

/** Données de l'éditeur à partir d'une séance type (date donnée pour une nouvelle séance prévue). */
export function donneesDeModele(m: ModeleSeance, date: string | null = null): DonneesSeance {
  return {
    titre: m.nom,
    sport: m.sport,
    sousSport: m.sousSport,
    type: m.type,
    date,
    tags: m.tags,
    notes: m.notes,
    structure: m.structure ?? { version: 1, elements: [], cible: null },
    dureeS: m.dureeS,
    distanceM: m.distanceM,
    deniveleM: m.deniveleM,
  };
}

/** Séance vide (nouvelle séance ou nouveau modèle). */
export function donneesVides(date: string | null): DonneesSeance {
  return {
    titre: "",
    sport: "course",
    sousSport: null,
    type: null,
    date,
    tags: [],
    notes: null,
    structure: { version: 1, elements: [], cible: null },
    dureeS: null,
    distanceM: null,
    deniveleM: null,
  };
}
