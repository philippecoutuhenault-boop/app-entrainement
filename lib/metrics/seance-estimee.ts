/**
 * Durée, distance et temps par zone estimés d'une séance prévue, à partir de
 * sa structure et des zones en vigueur à sa date (getZonesAt). Pur, sans accès
 * à la base. Rien n'est inventé : une valeur qu'on ne peut pas déduire reste
 * inconnue et la séance est marquée incomplète.
 *
 * Règles :
 * - Vitesse d'une étape (pour passer d'une durée à une distance, ou l'inverse) :
 *   cible d'allure → milieu de la zone ou de la plage; cible FC ou puissance →
 *   milieu de la zone d'allure du même numéro, si le sport a des zones d'allure
 *   (course). Sans zones d'allure (vélo, natation, trail) ou sans cible : aucune
 *   vitesse, donc distance inconnue pour une étape en durée et durée inconnue
 *   pour une étape en distance.
 * - Zones ouvertes (Z1 sans minimum, Z5 sans maximum) : on leur prête la
 *   largeur de la zone voisine pour trouver leur milieu.
 * - Plage précise : la zone est celle qui contient le milieu de la plage
 *   (valeur v dans la zone n si v ≥ min(n) et v < min(n + 1)).
 * - Un bloc répété compte autant de fois que ses répétitions.
 */
import type { NumeroZone, TypeZone, Zone } from "@/lib/metrics/zones";
import { NUMEROS_ZONE } from "@/lib/metrics/zones";
import type { ZonesParType } from "@/lib/seuils/types";
import { estBloc, type Cible, type Etape, type GenreEtape, type Structure } from "@/lib/seances/structure";

export interface BarreSeance {
  genre: GenreEtape;
  /** Durée de l'étape (s); null si inconnue. */
  dureeS: number | null;
  /** Zone de la cible; null si aucune cible ou zone introuvable. */
  zone: NumeroZone | null;
  /** Hauteur relative de 0 à 1 (0 = sans cible). */
  intensite: number;
  /** Description courte, ex. « 4 min · Z4 FC ». */
  libelle: string;
}

export interface EstimationSeance {
  dureeS: number;
  distanceM: number;
  /** Fausse si au moins une étape a une durée inconnue. */
  dureeComplete: boolean;
  /** Fausse si au moins une étape a une distance inconnue. */
  distanceComplete: boolean;
  /** Secondes par zone (cibles FC, allure ou puissance confondues). */
  tempsParZone: Record<NumeroZone, number>;
  /** Secondes sans cible ou sans zone connue. */
  sansZone: number;
  barres: BarreSeance[];
}

/** Durée et distance saisies d'une séance simple (sans éléments). */
export interface ValeursSaisies {
  dureeS: number | null;
  distanceM: number | null;
}

const zonesVides = (): Record<NumeroZone, number> => ({ 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 });

/** Bornes fermées d'une zone (zones ouvertes : largeur de la voisine). null si impossible. */
export function bornesZone(zones: readonly Zone[], n: NumeroZone): { min: number; max: number } | null {
  const z = zones.find((x) => x.numero === n);
  if (!z) return null;
  const largeur = (x: Zone | undefined) => (x && x.min !== null && x.max !== null ? x.max - x.min : null);
  let { min, max } = z;
  if (min === null && max !== null) {
    const l = largeur(zones.find((x) => x.numero === n + 1));
    if (l === null) return null;
    min = max - l;
  }
  if (max === null && min !== null) {
    const l = largeur(zones.find((x) => x.numero === n - 1));
    if (l === null) return null;
    max = min + l;
  }
  return min !== null && max !== null ? { min, max } : null;
}

export function milieuZone(zones: readonly Zone[], n: NumeroZone): number | null {
  const b = bornesZone(zones, n);
  return b ? (b.min + b.max) / 2 : null;
}

/** Zone qui contient une valeur (sous Z1 → Z1, au-delà de Z5 → Z5); null sans zones. */
export function zoneDe(zones: readonly Zone[], valeur: number): NumeroZone | null {
  if (zones.length === 0) return null;
  let resultat: NumeroZone = 1;
  for (const n of NUMEROS_ZONE) {
    const z = zones.find((x) => x.numero === n);
    if (z?.min != null && valeur >= z.min) resultat = n;
  }
  return resultat;
}

const zonesDuType = (zones: ZonesParType | null, type: TypeZone): Zone[] => zones?.[type] ?? [];

export function zoneCible(cible: Cible, zones: ZonesParType | null): NumeroZone | null {
  if (cible.mode === "zone") return cible.zone;
  return zoneDe(zonesDuType(zones, cible.type), (cible.min + cible.max) / 2);
}

/** Hauteur de la barre : position dans l'échelle des 5 zones (plage : position exacte). */
function intensiteCible(cible: Cible | null, zones: ZonesParType | null): number {
  if (!cible) return 0;
  const zone = zoneCible(cible, zones);
  if (zone === null) return 0.5;
  if (cible.mode === "zone") return zone / 5;
  const b = bornesZone(zonesDuType(zones, cible.type), zone);
  const milieu = (cible.min + cible.max) / 2;
  const fraction = b && b.max > b.min ? Math.min(1, Math.max(0, (milieu - b.min) / (b.max - b.min))) : 0.5;
  return (zone - 1 + fraction) / 5;
}

/** Vitesse estimée (km/h) d'une étape, ou null. */
export function vitesseCible(cible: Cible | null, zones: ZonesParType | null): number | null {
  if (!cible) return null;
  const allure = zonesDuType(zones, "allure");
  if (cible.type === "allure") {
    return cible.mode === "plage" ? (cible.min + cible.max) / 2 : milieuZone(allure, cible.zone);
  }
  const zone = zoneCible(cible, zones);
  return zone === null ? null : milieuZone(allure, zone);
}

const UNITE_CIBLE: Record<TypeZone, string> = { fc: "FC", allure: "allure", puissance: "W" };

function libelleEtape(e: Etape, zone: NumeroZone | null): string {
  const mesure =
    e.mesure.type === "duree"
      ? e.mesure.secondes % 60 === 0
        ? `${e.mesure.secondes / 60} min`
        : `${Math.floor(e.mesure.secondes / 60)} min ${e.mesure.secondes % 60} s`
      : e.mesure.metres >= 1000
        ? `${(e.mesure.metres / 1000).toLocaleString("fr-CA")} km`
        : `${e.mesure.metres} m`;
  if (!e.cible) return `${mesure} · sans cible`;
  return `${mesure} · ${zone ? `Z${zone}` : "zone ?"} ${UNITE_CIBLE[e.cible.type]}`;
}

/** Durée et distance d'une étape (une répétition). */
export function dureeDistanceEtape(
  e: Pick<Etape, "mesure" | "cible">,
  zones: ZonesParType | null,
): { dureeS: number | null; distanceM: number | null } {
  const v = vitesseCible(e.cible, zones);
  if (e.mesure.type === "duree") {
    return { dureeS: e.mesure.secondes, distanceM: v ? (e.mesure.secondes / 3600) * v * 1000 : null };
  }
  return { dureeS: v ? (e.mesure.metres / 1000 / v) * 3600 : null, distanceM: e.mesure.metres };
}

/**
 * Estimation d'une séance. Sans éléments (séance simple), la durée et la
 * distance saisies servent de base; une seule des deux suffit si la cible
 * donne une vitesse.
 */
export function estimerSeance(
  structure: Structure | null,
  zones: ZonesParType | null,
  saisies: ValeursSaisies = { dureeS: null, distanceM: null },
): EstimationSeance {
  const est: EstimationSeance = {
    dureeS: 0,
    distanceM: 0,
    dureeComplete: true,
    distanceComplete: true,
    tempsParZone: zonesVides(),
    sansZone: 0,
    barres: [],
  };

  const ajouter = (dureeS: number | null, distanceM: number | null, cible: Cible | null, fois: number) => {
    const zone = cible ? zoneCible(cible, zones) : null;
    if (dureeS === null) est.dureeComplete = false;
    else {
      est.dureeS += dureeS * fois;
      if (zone) est.tempsParZone[zone] += dureeS * fois;
      else est.sansZone += dureeS * fois;
    }
    if (distanceM === null) est.distanceComplete = false;
    else est.distanceM += distanceM * fois;
    return zone;
  };

  const elements = structure?.elements ?? [];
  if (elements.length === 0) {
    const cible = structure?.cible ?? null;
    const v = vitesseCible(cible, zones);
    let { dureeS, distanceM } = saisies;
    if (dureeS === null && distanceM !== null && v) dureeS = (distanceM / 1000 / v) * 3600;
    if (distanceM === null && dureeS !== null && v) distanceM = (dureeS / 3600) * v * 1000;
    if (dureeS === null && distanceM === null) {
      return { ...est, dureeComplete: false, distanceComplete: false };
    }
    const zone = ajouter(dureeS, distanceM, cible, 1);
    est.barres.push({
      genre: "effort",
      dureeS,
      zone,
      intensite: intensiteCible(cible, zones),
      libelle: cible ? `${zone ? `Z${zone}` : "zone ?"} ${UNITE_CIBLE[cible.type]}` : "sans cible",
    });
    return arrondir(est);
  }

  const traiter = (e: Etape, fois: number) => {
    const { dureeS, distanceM } = dureeDistanceEtape(e, zones);
    const zone = ajouter(dureeS, distanceM, e.cible, fois);
    const barre: BarreSeance = {
      genre: e.genre,
      dureeS,
      zone,
      intensite: intensiteCible(e.cible, zones),
      libelle: libelleEtape(e, zone),
    };
    return barre;
  };

  for (const el of elements) {
    if (estBloc(el)) {
      const barres = el.etapes.map((e) => traiter(e, el.repetitions));
      for (let i = 0; i < el.repetitions; i += 1) est.barres.push(...barres);
    } else {
      est.barres.push(traiter(el, 1));
    }
  }
  return arrondir(est);
}

function arrondir(est: EstimationSeance): EstimationSeance {
  return {
    ...est,
    dureeS: Math.round(est.dureeS),
    distanceM: Math.round(est.distanceM * 10) / 10,
    tempsParZone: Object.fromEntries(
      NUMEROS_ZONE.map((n) => [n, Math.round(est.tempsParZone[n])]),
    ) as Record<NumeroZone, number>,
    sansZone: Math.round(est.sansZone),
  };
}

/** Temps prévu par zone, séparé par type de cible (FC, allure, puissance). */
export interface TempsPrevuParType {
  parType: Record<TypeZone, Record<NumeroZone, number>>;
  /** Secondes sans cible, sans zone connue ou de durée inconnue (non comptées). */
  sansZone: number;
}

/**
 * Temps prévu dans chaque zone, par type de cible (l'estimation générale les
 * confond). Mêmes règles que estimerSeance : un bloc compte autant de fois que
 * ses répétitions; une séance simple prend sa durée saisie et sa cible.
 */
export function tempsParZoneParType(
  structure: Structure | null,
  zones: ZonesParType | null,
  saisies: ValeursSaisies = { dureeS: null, distanceM: null },
): TempsPrevuParType {
  const parType = {
    fc: zonesVides(),
    allure: zonesVides(),
    puissance: zonesVides(),
  } as Record<TypeZone, Record<NumeroZone, number>>;
  let sansZone = 0;
  const ajouter = (dureeS: number | null, cible: Cible | null, fois: number) => {
    if (dureeS === null) return;
    const zone = cible ? zoneCible(cible, zones) : null;
    if (cible && zone) parType[cible.type][zone] += dureeS * fois;
    else sansZone += dureeS * fois;
  };

  const elements = structure?.elements ?? [];
  if (elements.length === 0) {
    const cible = structure?.cible ?? null;
    let dureeS = saisies.dureeS;
    const v = vitesseCible(cible, zones);
    if (dureeS === null && saisies.distanceM !== null && v) dureeS = (saisies.distanceM / 1000 / v) * 3600;
    ajouter(dureeS, cible, 1);
  } else {
    for (const el of elements) {
      const etapes = estBloc(el) ? el.etapes : [el];
      const fois = estBloc(el) ? el.repetitions : 1;
      for (const e of etapes) ajouter(dureeDistanceEtape(e, zones).dureeS, e.cible, fois);
    }
  }
  for (const t of Object.keys(parType) as TypeZone[]) {
    for (const n of NUMEROS_ZONE) parType[t][n] = Math.round(parType[t][n]);
  }
  return { parType, sansZone: Math.round(sansZone) };
}
