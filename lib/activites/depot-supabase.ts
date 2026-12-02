import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { ErreurBase } from "@/lib/activites/erreur-base";
import type { DepotImport } from "@/lib/activites/import-commun";
import { getZonesAt } from "@/lib/seuils/zones-a-date";

/** Bucket privé des fichiers .FIT bruts (migration 20261201000100_import_fit.sql). */
export const BUCKET_FIT = "fichiers-fit";

/**
 * Dépôt d'import sur Supabase pour un utilisateur. Fonctionne avec le client de
 * session (soumis à la RLS) comme avec le client admin de la synchro : les
 * fonctions SQL *_pour reçoivent l'utilisateur en paramètre (migration
 * 20261202000100_synchro_garmin.sql).
 */
export function creerDepotSupabase(client: SupabaseClient, userId: string): DepotImport {
  return {
    userId,
    async trouverDoublon(debut, sport) {
      const { data, error } = await client.rpc("trouver_doublon_pour", {
        p_user_id: userId,
        p_debut: debut.toISOString(),
        p_sport: sport,
      });
      if (error) throw new ErreurBase(error.code, error.message, error.details);
      return typeof data === "string" ? data : null;
    },
    async televerser(chemin, octets) {
      const { error } = await client.storage
        .from(BUCKET_FIT)
        .upload(chemin, octets, { contentType: "application/octet-stream", upsert: true });
      if (error) throw new ErreurBase(undefined, error.message);
    },
    async supprimerFichier(chemin) {
      await client.storage.from(BUCKET_FIT).remove([chemin]);
    },
    async zonesFc(sport, debut) {
      // Un seul utilisateur : les seuils lus avec le client admin sont les siens.
      const zones = await getZonesAt(sport, debut, client);
      return zones?.zones.fc ?? [];
    },
    async importer(activite, flux) {
      const { data, error } = await client.rpc("importer_activite_pour", {
        p_user_id: userId,
        p_activite: activite,
        p_flux: flux,
      });
      if (error) throw new ErreurBase(error.code, error.message, error.details);
      return data as { statut: "importe" | "doublon"; id: string };
    },
  };
}
