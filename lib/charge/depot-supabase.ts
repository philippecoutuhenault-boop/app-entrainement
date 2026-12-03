import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { ErreurBase } from "@/lib/activites/erreur-base";
import type { ActiviteACalculer, ChargeActivite, DepotCharge, SeuilDate } from "@/lib/charge/recalcul";
import { decoderColonne, ENCODAGE_FLUX, octetsDepuisBytea } from "@/lib/fit/flux";
import type { SousSport, SportActivite } from "@/lib/fit/sport";
import { METHODES_CHARGE, type FluxCharge, type MethodeCharge } from "@/lib/metrics/charge/methode";
import type { TempsParZone } from "@/lib/metrics/temps-en-zones";
import { COLONNES_SEUIL, versSeuil, type LigneSeuil } from "@/lib/seuils/types";

/** L'API Supabase rend au plus 1000 lignes par requête. */
const PAGE = 1000;

type Num = number | string | null;
const nombre = (v: Num) => (v === null ? null : Number(v));

interface LigneActivite {
  id: string;
  debut: string;
  sport: string;
  sous_sport: string | null;
  duree_s: number;
  distance_m: Num;
  fc_moy: number | null;
  puissance_norm: number | null;
  temps_par_zone: TempsParZone | null;
}

interface LigneFlux {
  encodage: string;
  temps: string | null;
  fc: string | null;
  vitesse: string | null;
  puissance: string | null;
}

const COLONNES_A_CALCULER = "id, debut, sport, sous_sport, duree_s, distance_m, fc_moy, puissance_norm, temps_par_zone";

function colonne(v: string | null): (number | null)[] | null {
  return v ? decoderColonne(octetsDepuisBytea(v)) : null;
}

const echec = (e: { code?: string; message: string; details?: string | null }) =>
  new ErreurBase(e.code, e.message, e.details ?? undefined);

/**
 * Dépôt de recalcul de la charge sur Supabase pour un utilisateur. Fonctionne
 * avec le client de session (RLS) et avec le client admin de la synchro (on
 * filtre alors explicitement par utilisateur).
 */
export function creerDepotCharge(client: SupabaseClient, userId: string): DepotCharge {
  return {
    async activitesACalculer(limite) {
      const { data, error } = await client
        .from("activities")
        .select(COLONNES_A_CALCULER)
        .eq("user_id", userId)
        .is("methode_charge", null)
        .order("debut", { ascending: true })
        .limit(limite)
        .returns<LigneActivite[]>();
      if (error) throw echec(error);
      return (data ?? []).map(
        (l): ActiviteACalculer => ({
          id: l.id,
          debut: new Date(l.debut),
          sport: l.sport as SportActivite,
          sousSport: l.sous_sport as SousSport | null,
          dureeS: l.duree_s,
          distanceM: nombre(l.distance_m),
          fcMoy: l.fc_moy,
          puissanceNorm: l.puissance_norm,
          tempsParZone: l.temps_par_zone,
        }),
      );
    },

    async compterACalculer() {
      const { count, error } = await client
        .from("activities")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .is("methode_charge", null);
      if (error) throw echec(error);
      return count ?? 0;
    },

    async flux(activiteId): Promise<FluxCharge | null> {
      const { data, error } = await client
        .from("activity_streams")
        .select("encodage, temps, fc, vitesse, puissance")
        .eq("user_id", userId)
        .eq("activity_id", activiteId)
        .maybeSingle<LigneFlux>();
      if (error) throw echec(error);
      if (!data || data.encodage !== ENCODAGE_FLUX || !data.temps) return null;
      const temps = colonne(data.temps);
      if (!temps) return null;
      return {
        temps: temps.map((t) => t ?? 0),
        fc: colonne(data.fc),
        vitesse: colonne(data.vitesse),
        puissance: colonne(data.puissance),
      };
    },

    async seuils() {
      const { data, error } = await client
        .from("thresholds")
        .select(COLONNES_SEUIL)
        .eq("user_id", userId)
        .returns<LigneSeuil[]>();
      if (error) throw echec(error);
      return (data ?? []).map((l): SeuilDate => {
        const s = versSeuil(l);
        return {
          sport: s.sport,
          dateEffet: s.dateEffet,
          fcMax: s.fcMax,
          lt1Fc: s.lt1Fc,
          lt2Fc: s.lt2Fc,
          lt1Kmh: s.lt1Kmh,
          lt2Kmh: s.lt2Kmh,
          ftpW: s.ftpW,
          cssS100m: s.cssS100m,
        };
      });
    },

    async fcRepos() {
      const jours: { date: string; fcRepos: number | null }[] = [];
      for (let page = 0; ; page++) {
        const { data, error } = await client
          .from("wellness_daily")
          .select("date, fc_repos")
          .eq("user_id", userId)
          .not("fc_repos", "is", null)
          .order("date", { ascending: true })
          .range(page * PAGE, page * PAGE + PAGE - 1)
          .returns<{ date: string; fc_repos: number | null }[]>();
        if (error) throw echec(error);
        jours.push(...(data ?? []).map((l) => ({ date: l.date, fcRepos: l.fc_repos })));
        if (!data || data.length < PAGE) return jours;
      }
    },

    async enregistrerCharge(activiteId, c) {
      const { error } = await client
        .from("activities")
        .update({
          charge: c.charge,
          methode_charge: c.methode,
          charge_source: c.source,
          decouplage_pct: c.decouplagePct,
        })
        .eq("user_id", userId)
        .eq("id", activiteId);
      if (error) throw echec(error);
    },

    async chargesActivites() {
      const sortie: ChargeActivite[] = [];
      for (let page = 0; ; page++) {
        const { data, error } = await client
          .from("activities")
          .select("id, debut, sport, charge, methode_charge")
          .eq("user_id", userId)
          .order("debut", { ascending: true })
          .order("id", { ascending: true })
          .range(page * PAGE, page * PAGE + PAGE - 1)
          .returns<{ debut: string; sport: string; charge: Num; methode_charge: string | null }[]>();
        if (error) throw echec(error);
        for (const l of data ?? []) {
          const methode = (METHODES_CHARGE as readonly string[]).includes(l.methode_charge ?? "")
            ? (l.methode_charge as MethodeCharge)
            : null;
          sortie.push({
            debut: new Date(l.debut),
            sport: l.sport as SportActivite,
            // Charge pas encore calculée : comptée comme inconnue.
            charge: methode ? nombre(l.charge) : null,
            methode,
          });
        }
        if (!data || data.length < PAGE) return sortie;
      }
    },

    async remplacerDailyMetrics(lignes) {
      const { error } = await client.rpc("remplacer_daily_metrics_pour", {
        p_user_id: userId,
        p_lignes: lignes,
      });
      if (error) throw echec(error);
    },
  };
}
