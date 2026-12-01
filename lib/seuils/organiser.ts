/** Regroupe les seuils lus en base par sport pour la page Paramètres. Pur. */
import { seuilEnVigueur } from "@/lib/metrics/seuil-en-vigueur";
import type { SeuilAvecZones } from "@/lib/seuils/types";
import { SPORTS_PARAMETRES, type SportParametres } from "@/lib/seuils/validation";

export interface SeuilsDuSport {
  /** Seuil en vigueur à la date donnée (aujourd'hui), ou null. */
  enVigueur: SeuilAvecZones | null;
  /** Tous les seuils du sport, du plus récent au plus ancien (à venir compris). */
  historique: SeuilAvecZones[];
}

export function organiserParSport(
  seuils: readonly SeuilAvecZones[],
  date: string,
): Record<SportParametres, SeuilsDuSport> {
  const resultat = {} as Record<SportParametres, SeuilsDuSport>;
  for (const sport of SPORTS_PARAMETRES) {
    const historique = seuils
      .filter((s) => s.seuil.sport === sport)
      .sort((a, b) => b.seuil.dateEffet.localeCompare(a.seuil.dateEffet));
    const choisi = seuilEnVigueur(
      historique.map((s) => ({ s, dateEffet: s.seuil.dateEffet })),
      date,
    );
    const enVigueur = choisi?.s ?? null;
    resultat[sport] = { enVigueur, historique };
  }
  return resultat;
}
