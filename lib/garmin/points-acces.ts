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

/** Taille d'une page de la liste d'activités. */
export const TAILLE_PAGE_ACTIVITES = 20;

/** Liste d'activités d'une période, une page à la fois (start = rang de la première). */
export function cheminListeActivites(periode: Periode, start = 0, limit = TAILLE_PAGE_ACTIVITES): string {
  return `/activitylist-service/activities/search/activities?${new URLSearchParams({
    start: String(start),
    limit: String(limit),
    startDate: periode.debut,
    endDate: periode.fin,
  })}`;
}

/** Durée d'une tranche de l'import de l'historique, en jours. */
export const JOURS_PAR_TRANCHE = 7;

/**
 * Découpe [debut, fin] en tranches d'au plus « jours » jours, de la plus
 * récente à la plus ancienne. La dernière tranche peut être plus courte.
 */
export function decouperPeriode(debut: string, fin: string, jours = JOURS_PAR_TRANCHE): Periode[] {
  const tranches: Periode[] = [];
  for (let f = fin; f >= debut; f = ajouterJours(f, -jours)) {
    const d = ajouterJours(f, -(jours - 1));
    tranches.push({ debut: d < debut ? debut : d, fin: f });
  }
  return tranches;
}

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
      return [cheminListeActivites(periode)];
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
