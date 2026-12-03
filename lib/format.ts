/** Mise en forme des valeurs affichées (français du Québec, fuseau America/Toronto). */
import { FUSEAU } from "@/lib/dates";

/** Durée en h:mm:ss, ex. 2525 → « 0:42:05 ». */
export function formaterDuree(secondes: number): string {
  const s = Math.max(0, Math.round(secondes));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h}:${String(m).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

const km = new Intl.NumberFormat("fr-CA", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Distance en km, 2 décimales, ex. 9355 → « 9,36 km »; « — » si absente. */
export function formaterDistance(metres: number | null): string {
  return metres === null ? "—" : `${km.format(metres / 1000)} km`;
}

/** Dénivelé en m, ex. « 32 m »; « — » si absent. */
export function formaterDenivele(metres: number | null): string {
  return metres === null ? "—" : `${Math.round(metres)} m`;
}

const heure = new Intl.DateTimeFormat("fr-CA", {
  timeZone: FUSEAU,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Heure locale (Toronto), ex. « 14 h 37 ». */
export function formaterHeure(instant: Date): string {
  const parties = heure.formatToParts(instant);
  const h = parties.find((p) => p.type === "hour")?.value ?? "";
  const m = parties.find((p) => p.type === "minute")?.value ?? "";
  return `${h} h ${m}`;
}

/** Durée « 1 h 00 » (heures et minutes), ex. 3600 → « 1 h 00 », 2700 → « 0 h 45 ». */
export function formaterDureeHeures(secondes: number): string {
  const min = Math.max(0, Math.round(secondes / 60));
  return `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, "0")}`;
}
