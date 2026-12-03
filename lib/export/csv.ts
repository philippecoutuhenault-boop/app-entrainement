/**
 * Export CSV des tables (docs/SPEC.md, « Export »). Pur, sans accès à la base.
 * UTF-8 avec BOM (Excel reconnaît les accents), virgule, fins de ligne CRLF (RFC 4180).
 */

export const TABLES_EXPORT = [
  "activities",
  "planned_workouts",
  "workout_templates",
  "wellness_daily",
  "daily_metrics",
  "thresholds",
  "zones",
  "races",
] as const;
export type TableExport = (typeof TABLES_EXPORT)[number];

export const LIBELLES_TABLE: Record<TableExport, string> = {
  activities: "Activités",
  planned_workouts: "Séances prévues",
  workout_templates: "Séances types",
  wellness_daily: "Santé quotidienne (wellness_daily)",
  daily_metrics: "Charge quotidienne (daily_metrics)",
  thresholds: "Seuils",
  zones: "Zones",
  races: "Courses",
};

/** Colonnes jamais exportées (identifiant du compte). */
export const COLONNES_EXCLUES = new Set(["user_id"]);

export const estTableExport = (t: string): t is TableExport => (TABLES_EXPORT as readonly string[]).includes(t);

/** Valeur d'une cellule : null → vide, objet → JSON, le reste en texte. */
export function cellule(v: unknown): string {
  if (v === null || v === undefined) return "";
  const texte = typeof v === "object" ? JSON.stringify(v) : String(v);
  return /[",\r\n]/.test(texte) || /^\s|\s$/.test(texte) ? `"${texte.replaceAll('"', '""')}"` : texte;
}

/** Colonnes : celles de la première ligne, dans l'ordre, sans les colonnes exclues. */
export function colonnesDe(lignes: readonly Record<string, unknown>[]): string[] {
  const vues = new Set<string>();
  for (const l of lignes) for (const c of Object.keys(l)) if (!COLONNES_EXCLUES.has(c)) vues.add(c);
  return [...vues];
}

export function versCsv(lignes: readonly Record<string, unknown>[], colonnes = colonnesDe(lignes)): string {
  const rangs = [colonnes.map(cellule).join(",")];
  for (const l of lignes) rangs.push(colonnes.map((c) => cellule(l[c])).join(","));
  return `﻿${rangs.join("\r\n")}\r\n`;
}

/** Nom du fichier téléchargé, ex. « activities-2026-12-02.csv ». */
export const nomFichier = (table: TableExport, jour: string) => `${table}-${jour}.csv`;
