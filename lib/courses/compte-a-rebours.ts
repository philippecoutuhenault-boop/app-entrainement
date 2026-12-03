/** Comptes à rebours vers les courses (tableau de bord). Pur. */
import { joursEntre } from "@/lib/dates";

export interface CourseAVenir {
  nom: string;
  date: string;
  dateApproximative: boolean;
  priorite: "A" | "B" | "C";
  objectif: string | null;
}

/** Semaines entières restantes (0 dans la dernière semaine). */
export const semainesAvant = (date: string, aujourdhui: string) => Math.floor(joursEntre(aujourdhui, date) / 7);

/** « dans 13 semaines », « dans 5 jours », « demain », « aujourd'hui »; null si passée. */
export function libelleCompteARebours(date: string, aujourdhui: string): string | null {
  const jours = joursEntre(aujourdhui, date);
  if (jours < 0) return null;
  if (jours === 0) return "aujourd'hui";
  if (jours === 1) return "demain";
  const semaines = Math.floor(jours / 7);
  if (semaines === 0) return `dans ${jours} jours`;
  return `dans ${semaines} semaine${semaines > 1 ? "s" : ""}`;
}

/**
 * « dans 13 semaines et 3 jours », « dans 1 semaine », « dans 5 jours »,
 * « demain », « aujourd'hui »; null si passée.
 */
export function libelleSemainesEtJours(date: string, aujourdhui: string): string | null {
  const jours = joursEntre(aujourdhui, date);
  if (jours < 0) return null;
  if (jours === 0) return "aujourd'hui";
  if (jours === 1) return "demain";
  const semaines = Math.floor(jours / 7);
  const reste = jours % 7;
  const s = semaines > 0 ? `${semaines} semaine${semaines > 1 ? "s" : ""}` : null;
  const j = reste > 0 ? `${reste} jour${reste > 1 ? "s" : ""}` : null;
  return `dans ${[s, j].filter(Boolean).join(" et ")}`;
}

/** Date affichée : « 2027-03-06 », ou « vers le 2027-06-27 » si elle est à préciser. */
export const libelleDateCourse = (c: Pick<CourseAVenir, "date" | "dateApproximative">) =>
  c.dateApproximative ? `vers le ${c.date}` : c.date;

/** Courses d'aujourd'hui et à venir, la plus proche en premier. */
export function coursesAVenir<T extends Pick<CourseAVenir, "date">>(courses: readonly T[], aujourdhui: string): T[] {
  return courses.filter((c) => c.date >= aujourdhui).sort((a, b) => a.date.localeCompare(b.date));
}
