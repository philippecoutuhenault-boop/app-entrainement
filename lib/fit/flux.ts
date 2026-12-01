/**
 * Flux seconde par seconde d'un .FIT (messages « record ») et leur encodage
 * pour activity_streams : une colonne par mesure, tableau JSON compressé en
 * gzip (encodage « gzip-json »). Pur, sans accès à la base.
 */
import { gunzipSync, gzipSync } from "node:zlib";
import type { RecordFit } from "@/lib/fit/decodage";

export const ENCODAGE_FLUX = "gzip-json";

export const COLONNES_FLUX = ["fc", "vitesse", "puissance", "altitude"] as const;
export type ColonneFlux = (typeof COLONNES_FLUX)[number];

export interface Flux {
  /** s depuis le début de l'activité */
  temps: number[];
  /** bpm */
  fc: (number | null)[];
  /** m/s */
  vitesse: (number | null)[];
  /** W */
  puissance: (number | null)[];
  /** m */
  altitude: (number | null)[];
}

const valeur = (v: unknown, decimales: number): number | null => {
  if (typeof v !== "number" || !Number.isFinite(v)) return null;
  const f = 10 ** decimales;
  return Math.round(v * f) / f;
};

/** Colonnes alignées sur temps; une mesure absente vaut null. */
export function fluxDepuisRecords(records: readonly RecordFit[], debut: Date): Flux {
  const flux: Flux = { temps: [], fc: [], vitesse: [], puissance: [], altitude: [] };
  const t0 = debut.getTime();
  for (const r of records) {
    if (!(r.timestamp instanceof Date)) continue;
    flux.temps.push(Math.round((r.timestamp.getTime() - t0) / 1000));
    flux.fc.push(valeur(r.heartRate, 0));
    flux.vitesse.push(valeur(r.enhancedSpeed ?? r.speed, 3));
    flux.puissance.push(valeur(r.power, 0));
    flux.altitude.push(valeur(r.enhancedAltitude ?? r.altitude, 1));
  }
  return flux;
}

/** Tableau → JSON compressé en gzip. */
export function encoderColonne(valeurs: readonly (number | null)[]): Buffer {
  return gzipSync(JSON.stringify(valeurs));
}

/** JSON compressé en gzip → tableau. */
export function decoderColonne(octets: Uint8Array): (number | null)[] {
  return JSON.parse(gunzipSync(octets).toString("utf8")) as (number | null)[];
}

/**
 * Flux encodé pour la fonction SQL importer_activite : chaque colonne en base64
 * (decode(…, 'base64') côté SQL), null si la mesure est absente partout.
 */
export interface FluxEncode {
  nb_echantillons: number;
  encodage: typeof ENCODAGE_FLUX;
  temps: string;
  fc: string | null;
  vitesse: string | null;
  puissance: string | null;
  altitude: string | null;
}

export function encoderFlux(flux: Flux): FluxEncode {
  const colonne = (c: ColonneFlux) =>
    flux[c].some((v) => v !== null) ? encoderColonne(flux[c]).toString("base64") : null;
  return {
    nb_echantillons: flux.temps.length,
    encodage: ENCODAGE_FLUX,
    temps: encoderColonne(flux.temps).toString("base64"),
    fc: colonne("fc"),
    vitesse: colonne("vitesse"),
    puissance: colonne("puissance"),
    altitude: colonne("altitude"),
  };
}

/** bytea tel que renvoyé par l'API Supabase (texte « \x… » en hexadécimal) → octets. */
export function octetsDepuisBytea(texte: string): Buffer {
  if (!texte.startsWith("\\x")) {
    throw new Error("bytea attendu au format hexadécimal « \\x… »");
  }
  return Buffer.from(texte.slice(2), "hex");
}
