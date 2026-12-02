/**
 * Dépôt d'import en mémoire pour les tests. Reproduit la règle de doublon des
 * fonctions SQL (testée sur PostgreSQL dans tests/db/verifications.sql) :
 * même source + même identifiant externe, ou même famille de sport à 60 s près.
 */
import type { DepotImport } from "@/lib/activites/import-commun";
import type { ActiviteAImporter } from "@/lib/activites/preparation";

const famille = (s: string) =>
  s === "trail" ? "course" : s === "velo_route" || s === "home_trainer" ? "velo" : s;

export interface ActiviteMemoire {
  id: string;
  source: string;
  id_externe: string;
  debut: Date;
  sport: string;
  sous_sport?: string | null;
  sport_origine?: string | null;
}

export function depotMemoire(existantes: Omit<ActiviteMemoire, "id">[] = []) {
  const activites: ActiviteMemoire[] = existantes.map((a, i) => ({ ...a, id: `existante-${i + 1}` }));
  const fichiers = new Map<string, number>();
  const televersements: string[] = [];
  let n = 0;

  const doublon = (debut: Date, sport: string) =>
    activites.find(
      (a) => famille(a.sport) === famille(sport) && Math.abs(a.debut.getTime() - debut.getTime()) <= 60_000,
    )?.id ?? null;

  const depot: DepotImport = {
    userId: "utilisateur-1",
    trouverDoublon: async (debut, sport) => doublon(debut, sport),
    televerser: async (chemin, octets) => {
      televersements.push(chemin);
      fichiers.set(chemin, octets.length);
    },
    supprimerFichier: async (chemin) => {
      fichiers.delete(chemin);
    },
    zonesFc: async () => [],
    importer: async (a: ActiviteAImporter) => {
      const id =
        activites.find((x) => x.source === a.source && x.id_externe === a.id_externe)?.id ??
        doublon(new Date(a.debut), a.sport);
      if (id) return { statut: "doublon", id };
      n += 1;
      const nouvelle = { id: `nouvelle-${n}`, source: a.source, id_externe: a.id_externe, debut: new Date(a.debut), sport: a.sport,
        sous_sport: a.sous_sport, sport_origine: a.sport_origine };
      activites.push(nouvelle);
      return { statut: "importe", id: nouvelle.id };
    },
  };
  return { depot, activites, fichiers, televersements };
}
