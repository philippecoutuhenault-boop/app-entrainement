/** Réponses réelles anonymisées de l'API Garmin (tests/fixtures/garmin/). */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

export const DOSSIER_GARMIN = path.join(__dirname, "..", "fixtures", "garmin");
export const CHEMIN_FIT_COURSE = path.join(__dirname, "..", "fixtures", "course-2026-11-29.fit");

/** JSON du fixture dont le nom commence par ce préfixe (ex. « garmin-hrv- »). */
export function lireFixture(prefixe: string): unknown {
  const nom = readdirSync(DOSSIER_GARMIN).find((f) => f.startsWith(prefixe) && f.endsWith(".json"));
  if (!nom) throw new Error(`Fixture introuvable : ${prefixe}`);
  return JSON.parse(readFileSync(path.join(DOSSIER_GARMIN, nom), "utf8")) as unknown;
}

export const fixtures = {
  activites: () => lireFixture("garmin-activitylist-activities-"),
  resume: () => lireFixture("garmin-usersummary-dailysummaries-"),
  sommeil: () => lireFixture("garmin-sleep-dailySleepSummariesByDate-"),
  vfc: () => lireFixture("garmin-hrv-"),
};

/** Course du 2026-11-29 : même activité dans la liste Garmin et dans le .FIT de 1d. */
export const ID_COURSE_29 = "25239421358";
