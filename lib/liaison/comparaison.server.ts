import "server-only";

import { lireActivite, type ActiviteDetail } from "@/lib/activites/lecture";
import { exigerUtilisateur } from "@/lib/auth/session";
import { creerDepotCharge } from "@/lib/charge/depot-supabase";
import { lireDonneesCharge } from "@/lib/charge/lecture.server";
import { estimerChargeSeance } from "@/lib/charge/seances";
import { sportDesSeuils } from "@/lib/fit/sport";
import type { ChargeEstimee } from "@/lib/metrics/charge/seance-planifiee";
import type { FluxCharge } from "@/lib/metrics/charge/methode";
import {
  estStructuree,
  lignesZonesComparees,
  pasProfil,
  profilRealise,
  serieMesure,
  tempsEnZonesSerie,
  typeDominant,
  type LigneZoneComparee,
  type PointProfil,
} from "@/lib/metrics/comparaison";
import { estimerSeance, tempsParZoneParType, type BarreSeance } from "@/lib/metrics/seance-estimee";
import { NUMEROS_ZONE, type NumeroZone, type TypeZone } from "@/lib/metrics/zones";
import { lireSeancePrevue, lireZonesSeance } from "@/lib/seances/lecture";
import type { SeancePrevue } from "@/lib/seances/types";
import { getZonesAt } from "@/lib/seuils/zones-a-date";
import { creerClientServeur } from "@/lib/supabase/server";

export interface Comparaison {
  activite: ActiviteDetail;
  seance: SeancePrevue;
  prevu: { dureeS: number | null; distanceM: number | null; deniveleM: number | null; charge: ChargeEstimee };
  /** Type de zone comparé (celui des cibles de la séance; FC sans cible). */
  typeZones: TypeZone;
  /** Vraie si la séance a des cibles de ce type. */
  zonesPrevues: boolean;
  zones: LigneZoneComparee[];
  /** Séance structurée : barres prévues et profil réalisé sur le même axe. */
  profil: { barres: BarreSeance[]; mesure: TypeZone; points: PointProfil[]; axeS: number } | null;
}

const colonneFlux = (flux: FluxCharge, type: TypeZone) =>
  type === "fc" ? flux.fc : type === "allure" ? flux.vitesse : flux.puissance;

const aDesValeurs = (v: (number | null)[] | null): v is (number | null)[] => !!v && v.some((x) => x !== null && x > 0);

/** Données de la page de comparaison d'une activité liée; null si l'activité n'existe pas. */
export async function lireComparaison(activiteId: string): Promise<{ activite: ActiviteDetail; comparaison: Comparaison | null } | null> {
  const utilisateur = await exigerUtilisateur();
  const activite = await lireActivite(activiteId);
  if (!activite) return null;
  const seance = activite.seanceId ? await lireSeancePrevue(activite.seanceId) : null;
  if (!seance) return { activite, comparaison: null };

  const supabase = await creerClientServeur();
  const sportSeuil = sportDesSeuils(activite.sport);
  const [zonesPrevues, zonesRealisees, donneesCharge, flux] = await Promise.all([
    lireZonesSeance(seance.sport, seance.date),
    sportSeuil ? getZonesAt(sportSeuil, activite.debut, supabase) : Promise.resolve(null),
    lireDonneesCharge(),
    creerDepotCharge(supabase, utilisateur.id).flux(activite.id),
  ]);

  const saisies = { dureeS: seance.dureeS, distanceM: seance.distanceM };
  const estimation = estimerSeance(seance.structure, zonesPrevues, saisies);
  const structuree = estStructuree(seance.structure);
  const prevu = {
    dureeS: seance.dureeS ?? (structuree && estimation.dureeComplete ? estimation.dureeS : null),
    distanceM: seance.distanceM ?? (structuree && estimation.distanceComplete && estimation.distanceM > 0 ? estimation.distanceM : null),
    deniveleM: seance.deniveleM,
    charge: estimerChargeSeance(seance, donneesCharge),
  };

  // Temps par zone : type des cibles prévues (le plus de temps), sinon FC.
  const parType = tempsParZoneParType(seance.structure, zonesPrevues, saisies);
  const dominant = typeDominant(parType);
  const typeZones: TypeZone = dominant ?? "fc";
  const zonesDuType = zonesRealisees?.zones[typeZones] ?? [];
  let realise: Record<NumeroZone, number> | null = null;
  if (typeZones === "fc" && activite.tempsParZone?.fc) {
    const fc = activite.tempsParZone.fc;
    realise = Object.fromEntries(NUMEROS_ZONE.map((n) => [n, fc[`${n}`] ?? 0])) as Record<NumeroZone, number>;
  } else if (flux) {
    const valeurs = colonneFlux(flux, typeZones);
    if (aDesValeurs(valeurs)) realise = tempsEnZonesSerie(serieMesure(flux.temps, valeurs, typeZones), zonesDuType);
  }

  // Profil : mesure des cibles; si le flux manque, FC, puis allure, puis puissance.
  let profil: Comparaison["profil"] = null;
  if (structuree && flux) {
    const ordre: TypeZone[] = [typeZones, "fc", "allure", "puissance"];
    const mesure = ordre.find((t) => aDesValeurs(colonneFlux(flux, t)));
    if (mesure) {
      const serie = serieMesure(flux.temps, colonneFlux(flux, mesure)!, mesure);
      const dureePrevue = estimation.barres.reduce((s, b) => s + (b.dureeS ?? 0), 0);
      const axeS = Math.max(dureePrevue, serie.length);
      profil = { barres: estimation.barres, mesure, points: profilRealise(serie, pasProfil(axeS)), axeS };
    }
  }

  return {
    activite,
    comparaison: {
      activite,
      seance,
      prevu,
      typeZones,
      zonesPrevues: dominant !== null,
      zones: lignesZonesComparees(dominant ? parType.parType[dominant] : null, realise),
      profil,
    },
  };
}
