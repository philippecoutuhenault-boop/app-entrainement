/**
 * Validation d'un nouveau seuil avant l'enregistrement. Pure, sans accès à la base.
 * Renvoie les paramètres de la fonction SQL public.ajouter_seuil.
 */
import { estDateValide } from "@/lib/dates";
import {
  typesZonePourSport,
  validerZones,
  type Sport,
  type ValeursSeuil,
  type Zone,
} from "@/lib/metrics/zones";

/** Sports saisis dans Paramètres (le trail et la randonnée suivent la course). */
export const SPORTS_PARAMETRES = ["course", "velo", "natation"] as const satisfies readonly Sport[];
export type SportParametres = (typeof SPORTS_PARAMETRES)[number];

export interface NouveauSeuil {
  sport: SportParametres;
  dateEffet: string;
  valeurs: ValeursSeuil;
  zones: Zone[];
  source: string;
  notes: string;
}

export interface ParametresAjout {
  p_seuil: Record<string, string | number | null>;
  p_zones: { type: string; numero: number; min: number | null; max: number | null; estimee: boolean }[];
}

export type ResultatValidation =
  | { ok: true; parametres: ParametresAjout }
  | { ok: false; erreurs: string[] };

const estEntierDans = (v: number | null, min: number, max: number) =>
  v !== null && Number.isInteger(v) && v >= min && v <= max;
const estPositif = (v: number | null, max = 9999) =>
  v !== null && Number.isFinite(v) && v > 0 && v <= max;

function verifierFc(v: ValeursSeuil, erreurs: string[]) {
  if (!estEntierDans(v.fcMax, 100, 250)) erreurs.push("FC max : un entier entre 100 et 250 bpm.");
  if (!estEntierDans(v.lt1Fc, 60, 250)) erreurs.push("LT1 (FC) : un entier entre 60 et 250 bpm.");
  if (!estEntierDans(v.lt2Fc, 60, 250)) erreurs.push("LT2 (FC) : un entier entre 60 et 250 bpm.");
  if (v.lt1Fc !== null && v.lt2Fc !== null && v.lt1Fc >= v.lt2Fc) {
    erreurs.push("LT1 (FC) doit être plus bas que LT2.");
  }
  if (v.lt2Fc !== null && v.fcMax !== null && v.lt2Fc >= v.fcMax) {
    erreurs.push("LT2 (FC) doit être plus bas que la FC max.");
  }
}

/** Vérifie un nouveau seuil et ses zones (éventuellement ajustées à la main). */
export function validerNouveauSeuil(e: NouveauSeuil): ResultatValidation {
  const erreurs: string[] = [];
  const v = e.valeurs;

  if (!(SPORTS_PARAMETRES as readonly string[]).includes(e.sport)) {
    return { ok: false, erreurs: ["Sport inconnu."] };
  }
  if (!estDateValide(e.dateEffet)) erreurs.push("Date d'effet : format AAAA-MM-JJ.");

  const aFc = v.fcMax !== null || v.lt1Fc !== null || v.lt2Fc !== null;
  switch (e.sport) {
    case "course":
      verifierFc(v, erreurs);
      if (!estPositif(v.lt1Kmh, 40)) erreurs.push("LT1 (vitesse) : entre 0 et 40 km/h.");
      if (!estPositif(v.lt2Kmh, 40)) erreurs.push("LT2 (vitesse) : entre 0 et 40 km/h.");
      if (v.lt1Kmh !== null && v.lt2Kmh !== null && v.lt1Kmh >= v.lt2Kmh) {
        erreurs.push("LT1 (vitesse) doit être plus lent que LT2.");
      }
      break;
    case "velo":
      if (!estEntierDans(v.ftpW, 1, 2000)) erreurs.push("FTP : un entier entre 1 et 2000 W.");
      if (aFc) verifierFc(v, erreurs);
      break;
    case "natation":
      if (!estPositif(v.cssS100m, 600)) erreurs.push("CSS : une allure par 100 m (ex. 1:35).");
      break;
  }

  // Zones : seulement les types du sport, et tous ceux que les seuils permettent.
  const permis = typesZonePourSport(e.sport);
  if (e.zones.some((z) => !permis.includes(z.type))) {
    erreurs.push("Zones : type non prévu pour ce sport.");
  }
  const attendus = permis.filter((t) =>
    t === "fc" ? aFc : t === "allure" ? v.lt1Kmh !== null : v.ftpW !== null,
  );
  for (const t of attendus) {
    if (!e.zones.some((z) => z.type === t)) erreurs.push(`Zones ${t} manquantes.`);
  }
  erreurs.push(...validerZones(e.zones));
  if (e.zones.some((z) => [z.min, z.max].some((b) => b !== null && b >= 10000))) {
    erreurs.push("Zones : borne trop grande.");
  }

  if (erreurs.length > 0) return { ok: false, erreurs };

  const texte = (s: string) => (s.trim() === "" ? null : s.trim());
  return {
    ok: true,
    parametres: {
      p_seuil: {
        sport: e.sport,
        date_effet: e.dateEffet,
        fc_max: e.sport === "natation" ? null : v.fcMax,
        lt1_fc: e.sport === "natation" ? null : v.lt1Fc,
        lt2_fc: e.sport === "natation" ? null : v.lt2Fc,
        lt1_allure_kmh: e.sport === "course" ? v.lt1Kmh : null,
        lt2_allure_kmh: e.sport === "course" ? v.lt2Kmh : null,
        ftp_w: e.sport === "velo" ? v.ftpW : null,
        css_s_100m: e.sport === "natation" ? v.cssS100m : null,
        source: texte(e.source),
        notes: texte(e.notes),
      },
      p_zones: e.zones.map((z) => ({
        type: z.type,
        numero: z.numero,
        min: z.min,
        max: z.max,
        estimee: z.estimee,
      })),
    },
  };
}
