/**
 * Opérations du calendrier, sans accès à la base : valeurs prévues à
 * enregistrer, copie d'une semaine, séance créée depuis un modèle. Pur.
 */
import { ajouterJours, debutSemaine, joursEntre } from "@/lib/dates";
import type { EstimationSeance } from "@/lib/metrics/seance-estimee";
import type { DonneesSeance, ModeleSeance, SeancePrevue } from "@/lib/seances/types";

/** Durée et distance prévues : estimation des étapes, ou valeurs saisies d'une séance simple. */
export function valeursPrevues(
  d: Pick<DonneesSeance, "structure" | "dureeS" | "distanceM" | "deniveleM">,
  est: EstimationSeance,
): { dureeS: number | null; distanceM: number | null; deniveleM: number | null } {
  const positif = (v: number) => (v > 0 ? v : null);
  if (d.structure.elements.length > 0) {
    return { dureeS: positif(est.dureeS), distanceM: positif(est.distanceM), deniveleM: d.deniveleM };
  }
  return {
    dureeS: d.dureeS ?? positif(est.dureeS),
    distanceM: d.distanceM ?? positif(est.distanceM),
    deniveleM: d.deniveleM,
  };
}

export type SeanceACreer = Omit<SeancePrevue, "id">;

/** Copie d'un objet sans son identifiant. */
function sansId<T extends { id: string }>(o: T): Omit<T, "id"> {
  const copie: Partial<T> = { ...o };
  delete copie.id;
  return copie as Omit<T, "id">;
}

/**
 * Copies des séances d'une semaine (lundi → dimanche) vers une autre : même
 * jour de la semaine, placées après les séances déjà présentes ce jour-là.
 * Rien n'est remplacé ni supprimé.
 */
export function copiesSemaine(
  source: readonly SeancePrevue[],
  cible: readonly Pick<SeancePrevue, "date" | "ordre">[],
  lundiSource: string,
  lundiCible: string,
): SeanceACreer[] {
  const de = debutSemaine(lundiSource);
  const vers = debutSemaine(lundiCible);
  const decalage = joursEntre(de, vers);
  const dernierOrdre = new Map<string, number>();
  for (const c of cible) dernierOrdre.set(c.date, Math.max(dernierOrdre.get(c.date) ?? -1, c.ordre));

  return [...source]
    .filter((s) => s.date >= de && s.date <= ajouterJours(de, 6))
    .sort((a, b) => (a.date === b.date ? a.ordre - b.ordre : a.date < b.date ? -1 : 1))
    .map((avecId) => {
      const s = sansId(avecId);
      const date = ajouterJours(s.date, decalage);
      const ordre = (dernierOrdre.get(date) ?? -1) + 1;
      dernierOrdre.set(date, ordre);
      return { ...s, date, ordre };
    });
}

/** Séance prévue créée à partir d'une séance type. */
export function seanceDepuisModele(m: ModeleSeance, date: string, ordre: number): SeanceACreer {
  return {
    date,
    ordre,
    titre: m.nom,
    sport: m.sport,
    sousSport: m.sousSport,
    type: m.type,
    templateId: m.id,
    structure: m.structure,
    dureeS: m.dureeS,
    distanceM: m.distanceM,
    deniveleM: m.deniveleM,
    notes: m.notes,
  };
}

/** Copie d'une séance type (« Dupliquer »). */
export function copieModele(m: ModeleSeance): Omit<ModeleSeance, "id"> {
  return { ...sansId(m), nom: `${m.nom} (copie)`.slice(0, 200) };
}
