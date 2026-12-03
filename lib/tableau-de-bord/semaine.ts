/**
 * Semaine du tableau de bord : du lundi 00:00 au dimanche 23:59:59,999, à
 * Toronto. Pur, sans accès à la base.
 */
import { ajouterJours, dateLocale, debutSemaine, minuitToronto } from "@/lib/dates";

export interface BornesSemaine {
  /** Lundi et dimanche (AAAA-MM-JJ, Toronto). */
  lundi: string;
  dimanche: string;
  /** Lundi 00:00 à Toronto (inclus). */
  debut: Date;
  /** Dimanche 23:59:59,999 à Toronto (inclus). */
  fin: Date;
}

/** Semaine qui contient ce jour (AAAA-MM-JJ) ou cet instant (classé au jour de Toronto). */
export function bornesSemaine(jourOuInstant: string | Date): BornesSemaine {
  const jour = typeof jourOuInstant === "string" ? jourOuInstant : dateLocale(jourOuInstant);
  const lundi = debutSemaine(jour);
  const lundiSuivant = ajouterJours(lundi, 7);
  return {
    lundi,
    dimanche: ajouterJours(lundi, 6),
    debut: minuitToronto(lundi),
    fin: new Date(minuitToronto(lundiSuivant).getTime() - 1),
  };
}

/** Vrai si l'instant est dans la semaine (bornes incluses). */
export const dansSemaine = (b: BornesSemaine, instant: Date) =>
  instant.getTime() >= b.debut.getTime() && instant.getTime() <= b.fin.getTime();

/** Les n dernières semaines (lundis), la plus ancienne d'abord, la semaine de ce jour en dernier. */
export function dernieresSemaines(jour: string, n: number): string[] {
  const lundi = debutSemaine(jour);
  return Array.from({ length: n }, (_, i) => ajouterJours(lundi, -7 * (n - 1 - i)));
}
