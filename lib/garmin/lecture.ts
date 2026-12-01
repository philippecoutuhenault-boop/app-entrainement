/**
 * Lecture des réponses JSON de l'API personnelle Garmin (forme vérifiée avec la
 * page Diagnostic, voir tests/fixtures/garmin/). Pur, sans réseau ni base.
 * Toute valeur absente, invalide ou hors des bornes de la base est ignorée.
 */
import { estDateValide } from "@/lib/dates";
import { estIdActivite } from "@/lib/garmin/points-acces";

type Objet = Record<string, unknown>;

const estObjet = (v: unknown): v is Objet => typeof v === "object" && v !== null && !Array.isArray(v);
const champ = (o: unknown, ...chemin: string[]): unknown =>
  chemin.reduce<unknown>((acc, cle) => (estObjet(acc) ? acc[cle] : undefined), o);

/** Nombre fini dans [min, max], arrondi si demandé; sinon undefined. */
function nombre(v: unknown, min: number, max: number, arrondi = true): number | undefined {
  if (typeof v !== "number" || !Number.isFinite(v) || v < min || v > max) return undefined;
  return arrondi ? Math.round(v) : Math.round(v * 10) / 10;
}

const dateOuNull = (v: unknown): string | null => (typeof v === "string" && estDateValide(v) ? v : null);

// ---------------------------------------------------------------- activités

export interface ActiviteListe {
  /** Identifiant d'activité Garmin (chiffres). */
  idGarmin: string;
  /** Début, instant UTC. */
  debut: Date;
  /** Type Garmin (ex. « running »), pour les messages. */
  type: string;
  nom: string;
}

/** « 2026-11-29 18:42:34 » (heure GMT) → instant. */
function instantGmt(v: unknown): Date | null {
  if (typeof v !== "string") return null;
  const m = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})/.exec(v);
  if (!m) return null;
  const d = new Date(`${m[1]}T${m[2]}Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Activités de la réponse activitylist-service (tableau). Les entrées illisibles sont ignorées. */
export function activitesDeLaListe(json: unknown): ActiviteListe[] {
  if (!Array.isArray(json)) return [];
  const liste: ActiviteListe[] = [];
  for (const a of json) {
    const id = champ(a, "activityId");
    const idGarmin = typeof id === "number" && Number.isSafeInteger(id) ? String(id) : typeof id === "string" ? id : "";
    if (!estIdActivite(idGarmin)) continue;
    const debut =
      instantGmt(champ(a, "startTimeGMT")) ??
      (typeof champ(a, "beginTimestamp") === "number" ? new Date(champ(a, "beginTimestamp") as number) : null);
    if (!debut || Number.isNaN(debut.getTime())) continue;
    const type = champ(a, "activityType", "typeKey");
    const nom = champ(a, "activityName");
    liste.push({
      idGarmin,
      debut,
      type: typeof type === "string" ? type : "inconnu",
      nom: typeof nom === "string" ? nom : "",
    });
  }
  return liste;
}

// ---------------------------------------------------------------- santé

/** Champs de wellness_daily remplis par Garmin. Un champ absent n'est pas fourni. */
export interface ValeursSante {
  vfc_rmssd?: number;
  fc_repos?: number;
  sommeil_duree_s?: number;
  sommeil_score?: number;
  body_battery_max?: number;
  body_battery_min?: number;
  stress_moy?: number;
}

export interface JourSante {
  date: string;
  valeurs: ValeursSante;
}

export interface ReponsesSante {
  /** usersummary-service/v2/dailysummaries : { data: [...] } */
  resume?: unknown;
  /** sleep-service/sleep/dailySleepSummariesByDate : [...] */
  sommeil?: unknown;
  /** hrv-service/hrv/daily : { hrvSummaries: [...] } */
  vfc?: unknown;
}

const liste = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

/**
 * Une ligne par date avec au moins une valeur, triée par date.
 * - résumé : FC au repos, stress moyen, Body Battery max et min (Garmin met
 *   une valeur négative quand il n'a pas de mesure : ignorée);
 * - sommeil : durée et score global;
 * - VFC : rMSSD moyen de la nuit (lastNightAvg).
 */
export function santeParJour(reponses: ReponsesSante): JourSante[] {
  const jours = new Map<string, ValeursSante>();
  const ajouter = (date: string | null, valeurs: ValeursSante) => {
    if (!date) return;
    const definies = Object.fromEntries(Object.entries(valeurs).filter(([, v]) => v !== undefined));
    if (Object.keys(definies).length === 0) return;
    jours.set(date, { ...jours.get(date), ...definies });
  };

  for (const j of liste(champ(reponses.resume, "data"))) {
    ajouter(dateOuNull(champ(j, "calendarDate")), {
      fc_repos: nombre(champ(j, "heartRate", "restingValue"), 20, 150),
      stress_moy: nombre(champ(j, "stress", "avgLevel"), 0, 100),
      body_battery_max: nombre(champ(j, "bodyBattery", "maxValue"), 0, 100),
      body_battery_min: nombre(champ(j, "bodyBattery", "minValue"), 0, 100),
    });
  }

  for (const s of liste(reponses.sommeil)) {
    ajouter(dateOuNull(champ(s, "calendarDate")), {
      sommeil_duree_s: nombre(champ(s, "sleepTimeSeconds"), 0, 86_400),
      sommeil_score: nombre(champ(s, "sleepScores", "overall", "value"), 0, 100),
    });
  }

  for (const v of liste(champ(reponses.vfc, "hrvSummaries"))) {
    ajouter(dateOuNull(champ(v, "calendarDate")), {
      vfc_rmssd: nombre(champ(v, "lastNightAvg"), 0, 9999.9, false),
    });
  }

  return [...jours.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, valeurs]) => ({ date, valeurs }));
}
