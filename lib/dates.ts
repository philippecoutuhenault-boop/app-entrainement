/** Dates au format AAAA-MM-JJ, dans le fuseau America/Toronto. */

export const FUSEAU = "America/Toronto";

const formatJour = new Intl.DateTimeFormat("en-CA", {
  timeZone: FUSEAU,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Jour local (Toronto) d'un instant, au format AAAA-MM-JJ. */
export function dateLocale(instant: Date): string {
  return formatJour.format(instant);
}

/** Aujourd'hui à Toronto, au format AAAA-MM-JJ. */
export function aujourdhui(maintenant: Date = new Date()): string {
  return dateLocale(maintenant);
}

/** Vrai si le texte est une date AAAA-MM-JJ qui existe au calendrier. */
export function estDateValide(texte: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texte);
  if (!m) return false;
  const [a, mo, j] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const d = new Date(Date.UTC(a, mo - 1, j));
  return d.getUTCFullYear() === a && d.getUTCMonth() === mo - 1 && d.getUTCDate() === j;
}
