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

/** Ajoute (ou retire) des jours de calendrier à une date AAAA-MM-JJ. */
export function ajouterJours(date: string, jours: number): string {
  const [a, m, j] = date.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(a, m - 1, j + jours)).toISOString().slice(0, 10);
}

/** Nombre de jours de calendrier de « debut » à « fin » (négatif si fin est avant). */
export function joursEntre(debut: string, fin: string): number {
  const ms = (d: string) => {
    const [a, m, j] = d.split("-").map(Number) as [number, number, number];
    return Date.UTC(a, m - 1, j);
  };
  return Math.round((ms(fin) - ms(debut)) / 86_400_000);
}

/** Lundi de la semaine d'une date AAAA-MM-JJ (semaines du lundi au dimanche). */
export function debutSemaine(date: string): string {
  const [a, m, j] = date.split("-").map(Number) as [number, number, number];
  const jourSemaine = new Date(Date.UTC(a, m - 1, j)).getUTCDay(); // 0 = dimanche
  return ajouterJours(date, -((jourSemaine + 6) % 7));
}

/** Premier jour du mois d'une date AAAA-MM-JJ. */
export function debutMois(date: string): string {
  return `${date.slice(0, 7)}-01`;
}

/** Premier jour du mois suivant (ou précédent si n < 0), n mois plus loin. */
export function ajouterMois(date: string, n: number): string {
  const [a, m] = date.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(a, m - 1 + n, 1)).toISOString().slice(0, 10);
}

const formatHeureToronto = new Intl.DateTimeFormat("en-CA", {
  timeZone: FUSEAU,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/**
 * Instant de minuit (00:00) à Toronto pour un jour AAAA-MM-JJ. Toronto est à
 * UTC−5 (heure normale) ou UTC−4 (heure avancée); les changements d'heure ont
 * lieu à 2 h, donc minuit existe toujours, une seule fois.
 */
export function minuitToronto(jour: string): Date {
  const [a, m, j] = jour.split("-").map(Number) as [number, number, number];
  for (const decalage of [4, 5]) {
    const candidat = new Date(Date.UTC(a, m - 1, j, decalage));
    if (dateLocale(candidat) === jour && formatHeureToronto.format(candidat) === "00:00") return candidat;
  }
  throw new Error(`Minuit introuvable à Toronto pour ${jour}`);
}
