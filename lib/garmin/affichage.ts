import type { CorpsReponse } from "@/lib/garmin/client";

export interface ActiviteListee {
  id: string;
  nom: string;
  debut: string | null;
}

/**
 * Activités trouvées dans la réponse de la liste Garmin (tableau d'objets avec
 * activityId), pour choisir celle dont on télécharge le .FIT. Tolérant : un
 * format inattendu donne une liste vide.
 */
export function activitesDeLaListe(valeur: unknown): ActiviteListee[] {
  const tableau = Array.isArray(valeur)
    ? valeur
    : valeur && typeof valeur === "object" && Array.isArray((valeur as { activityList?: unknown }).activityList)
      ? (valeur as { activityList: unknown[] }).activityList
      : [];
  const liste: ActiviteListee[] = [];
  for (const a of tableau) {
    if (!a || typeof a !== "object") continue;
    const o = a as Record<string, unknown>;
    const id = o.activityId;
    if (typeof id !== "number" && typeof id !== "string") continue;
    liste.push({
      id: String(id),
      nom: typeof o.activityName === "string" ? o.activityName : "Activité",
      debut: typeof o.startTimeLocal === "string" ? o.startTimeLocal : null,
    });
  }
  return liste;
}

/** Texte affiché pour le corps d'une réponse. */
export function texteCorps(corps: CorpsReponse): string {
  switch (corps.type) {
    case "vide":
      return "(réponse vide)";
    case "json":
      return JSON.stringify(corps.valeur, null, 2);
    case "texte":
      return corps.valeur;
    case "binaire":
      return `(fichier binaire, ${corps.taille.toLocaleString("fr-CA")} octets)`;
  }
}

/** Nom du fichier téléchargé : garmin-<service>-<horodatage>.json, ou .zip pour un fichier. */
export function nomFichier(pointAcces: string, corps: CorpsReponse, horodatage: string): string {
  const url = new URL(pointAcces);
  const morceaux = url.pathname.split("/").filter(Boolean);
  const service = (morceaux[0] ?? "garmin").replace(/-service$/, "");
  const fin = morceaux.at(-1) ?? "";
  const base = `garmin-${service}-${fin}`.replace(/[^\w.-]+/g, "_").slice(0, 80);
  const extension = corps.type === "binaire" ? "zip" : corps.type === "json" ? "json" : "txt";
  return `${base}-${horodatage}.${extension}`;
}

/**
 * Champ de position à retirer avant de partager une réponse (sans tenir
 * compte de la casse) :
 * - nom exact lat, lon, lng, latitude ou longitude;
 * - nom qui se termine par Latitude ou Longitude (startLatitude, endLongitude…);
 * - nom qui contient Position ou Polyline (geoPositions, geoPolylineDTO…).
 * Les autres champs restent, pour que les exemples soient fidèles
 * (calculatedRestingHeartRate, accumulatedXxx, relativeXxx…).
 */
export function estChampPosition(nom: string): boolean {
  return /^(lat|lon|lng)$|(latitude|longitude)$|position|polyline/i.test(nom);
}

/** Copie du JSON sans les champs de position, à toute profondeur. */
export function anonymiser(valeur: unknown): unknown {
  if (Array.isArray(valeur)) return valeur.map(anonymiser);
  if (valeur && typeof valeur === "object") {
    return Object.fromEntries(
      Object.entries(valeur)
        .filter(([cle]) => !estChampPosition(cle))
        .map(([cle, v]) => [cle, anonymiser(v)]),
    );
  }
  return valeur;
}
