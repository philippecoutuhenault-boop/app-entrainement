import { ajouterJours } from "@/lib/dates";

/**
 * Points d'accès de l'API personnelle Garmin utilisés par le diagnostic.
 * Il n'y a pas encore de docs/garmin-api/openapi.json : ces chemins viennent
 * du client Python officiel de Garmin (garmin/connect-personal-api-python,
 * client.py). À confirmer avec la page Diagnostic.
 */
export const TYPES_DIAGNOSTIC = [
  "activites",
  "fit",
  "resume",
  "sommeil",
  "vfc",
  "bodyBattery",
  "fcRepos",
] as const;
export type TypeDiagnostic = (typeof TYPES_DIAGNOSTIC)[number];

export interface PointAcces {
  libelle: string;
  description: string;
  /** Fichier attendu (zip) plutôt que du JSON. */
  fichier?: boolean;
  /** Demande un identifiant d'activité. */
  avecActivite?: boolean;
}

export const POINTS_ACCES: Record<TypeDiagnostic, PointAcces> = {
  activites: { libelle: "Activités (3 jours)", description: "Liste des activités des 3 derniers jours." },
  fit: {
    libelle: "Fichier .FIT",
    description: "Fichier d'origine d'une activité (zip qui contient le .FIT).",
    fichier: true,
    avecActivite: true,
  },
  resume: { libelle: "Résumé quotidien", description: "Résumés quotidiens des 3 derniers jours." },
  sommeil: { libelle: "Sommeil", description: "Résumés de sommeil des 3 derniers jours." },
  vfc: { libelle: "VFC", description: "Variabilité de la fréquence cardiaque, 3 derniers jours." },
  bodyBattery: { libelle: "Body Battery", description: "Body Battery quotidien, 3 derniers jours." },
  fcRepos: {
    libelle: "FC au repos",
    description: "FC du jour (contient la FC au repos), un appel par jour, 3 derniers jours.",
  },
};

export interface Periode {
  debut: string;
  fin: string;
}

/** Les 3 derniers jours : aujourd'hui (Toronto) et les 2 jours d'avant. */
export function troisDerniersJours(aujourdhui: string): Periode {
  return { debut: ajouterJours(aujourdhui, -2), fin: aujourdhui };
}

function jours({ debut, fin }: Periode): string[] {
  const liste: string[] = [];
  for (let d = debut; d <= fin; d = ajouterJours(d, 1)) liste.push(d);
  return liste;
}

const plage = ({ debut, fin }: Periode) =>
  new URLSearchParams({ startDate: debut, endDate: fin }).toString();

/** Identifiant d'activité Garmin : chiffres seulement. */
export function estIdActivite(id: string): boolean {
  return /^\d{1,20}$/.test(id);
}

/**
 * Chemins à appeler pour un type de données (plusieurs pour la FC au repos,
 * qui se lit jour par jour). Lève une erreur si l'identifiant d'activité manque.
 */
export function cheminsDiagnostic(
  type: TypeDiagnostic,
  periode: Periode,
  idActivite?: string,
): string[] {
  switch (type) {
    case "activites":
      return [
        `/activitylist-service/activities/search/activities?${new URLSearchParams({
          start: "0",
          limit: "20",
          startDate: periode.debut,
          endDate: periode.fin,
        })}`,
      ];
    case "fit":
      if (!idActivite || !estIdActivite(idActivite)) {
        throw new Error("Identifiant d'activité manquant ou invalide (chiffres seulement).");
      }
      return [`/download-service/files/activity/${idActivite}`];
    case "resume":
      return [`/usersummary-service/v2/dailysummaries?${plage(periode)}`];
    case "sommeil":
      return [`/sleep-service/sleep/dailySleepSummariesByDate?${plage(periode)}`];
    case "vfc":
      return [`/hrv-service/hrv/daily/${periode.debut}/${periode.fin}`];
    case "bodyBattery":
      return [`/wellness-service/wellness/bodyBattery/reports/daily?${plage(periode)}`];
    case "fcRepos":
      return jours(periode).map(
        (d) => `/wellness-service/wellness/dailyHeartRate?${new URLSearchParams({ date: d })}`,
      );
  }
}
