/**
 * Calcul des zones à partir des seuils. Pur, sans accès à la base.
 *
 * Unités : FC en bpm (entiers), allure en km/h (2 décimales), puissance en W (entiers).
 * Convention de classement (comme la table zones) : une valeur est dans la zone n
 * si elle est >= min(n) et < min(n + 1). min ou max null = zone ouverte.
 *
 * Les règles reproduisent exactement les tableaux de docs/SPEC.md
 * (test lactate d'avril 2026 : LT1 160 bpm / 14 km/h, LT2 180 bpm / 17 km/h,
 * FC max 198 bpm, FTP 287 W).
 */

export const SPORTS = ["course", "trail", "randonnee", "velo", "natation"] as const;
export type Sport = (typeof SPORTS)[number];

export const TYPES_ZONE = ["fc", "allure", "puissance"] as const;
export type TypeZone = (typeof TYPES_ZONE)[number];

export type NumeroZone = 1 | 2 | 3 | 4 | 5;
export const NUMEROS_ZONE: readonly NumeroZone[] = [1, 2, 3, 4, 5];

export interface Zone {
  type: TypeZone;
  numero: NumeroZone;
  min: number | null;
  max: number | null;
  /** Valeur provisoire (ex. zones FC vélo tirées de la course). */
  estimee: boolean;
}

/** Seuils d'un sport à une date d'effet (champs de la table thresholds). */
export interface ValeursSeuil {
  fcMax: number | null;
  lt1Fc: number | null;
  lt2Fc: number | null;
  lt1Kmh: number | null;
  lt2Kmh: number | null;
  ftpW: number | null;
  /** CSS natation en secondes par 100 m; null = à tester. */
  cssS100m: number | null;
}

/** Écart des zones FC vélo estimées par rapport à la course (docs/SPEC.md). */
export const ECART_FC_VELO_BPM = 8;

/** Le type de zone garde-t-il des bornes entières (bpm, W) ? */
export function estEntier(type: TypeZone): boolean {
  return type !== "allure";
}

const arrondi2 = (x: number) => Math.round(x * 100) / 100;

/**
 * Zones FC (5 zones) à partir de LT1, LT2 et FC max :
 * Z1 LT1−40 → LT1−21 · Z2 LT1−20 → LT1 · Z3 LT1+1 → LT2−6 · Z4 LT2−5 → LT2+2 · Z5 LT2+3 → FC max.
 */
export function zonesFc(lt1: number, lt2: number, fcMax: number, estimee = false): Zone[] {
  const bornes: [number, number][] = [
    [lt1 - 40, lt1 - 21],
    [lt1 - 20, lt1],
    [lt1 + 1, lt2 - 6],
    [lt2 - 5, lt2 + 2],
    [lt2 + 3, fcMax],
  ];
  return bornes.map(([min, max], i) => ({
    type: "fc",
    numero: NUMEROS_ZONE[i]!,
    min: Math.round(min),
    max: Math.round(max),
    estimee,
  }));
}

/**
 * Zones d'allure course (km/h) à partir des vitesses à LT1 et LT2 :
 * Z1 < LT1−1,5 · Z2 LT1−1,5 → LT1 · Z3 LT1 → LT2−1 · Z4 LT2−1 → LT2+0,5 · Z5 > LT2+0,5.
 */
export function zonesAllure(lt1Kmh: number, lt2Kmh: number): Zone[] {
  const b = [lt1Kmh - 1.5, lt1Kmh, lt2Kmh - 1, lt2Kmh + 0.5].map(arrondi2);
  const bornes: [number | null, number | null][] = [
    [null, b[0]!],
    [b[0]!, b[1]!],
    [b[1]!, b[2]!],
    [b[2]!, b[3]!],
    [b[3]!, null],
  ];
  return bornes.map(([min, max], i) => ({
    type: "allure",
    numero: NUMEROS_ZONE[i]!,
    min,
    max,
    estimee: false,
  }));
}

/** Pourcentages de FTP des bornes de puissance : début de Z2, fin de Z2, Z3, Z4. */
export const POURCENTS_FTP = [56, 75, 90, 105] as const;

/**
 * Zones de puissance (W) à partir de la FTP. b = ⌊% × FTP⌋ pour 56, 75, 90, 105 % :
 * Z1 < b56 · Z2 b56 → b75 · Z3 b75+1 → b90 · Z4 b90+1 → b105 · Z5 ≥ b105+1.
 */
export function zonesPuissance(ftpW: number): Zone[] {
  const [b56, b75, b90, b105] = POURCENTS_FTP.map((p) => Math.floor((p * ftpW) / 100 + 1e-9)) as [
    number,
    number,
    number,
    number,
  ];
  const bornes: [number | null, number | null][] = [
    [null, b56 - 1],
    [b56, b75],
    [b75 + 1, b90],
    [b90 + 1, b105],
    [b105 + 1, null],
  ];
  return bornes.map(([min, max], i) => ({
    type: "puissance",
    numero: NUMEROS_ZONE[i]!,
    min,
    max,
    estimee: false,
  }));
}

/** Seuils FC vélo estimés à partir de la course : LT1 et LT2 moins 8 bpm, FC max inchangée. */
export function fcVeloEstimee(course: Pick<ValeursSeuil, "fcMax" | "lt1Fc" | "lt2Fc">) {
  return {
    fcMax: course.fcMax,
    lt1Fc: course.lt1Fc === null ? null : course.lt1Fc - ECART_FC_VELO_BPM,
    lt2Fc: course.lt2Fc === null ? null : course.lt2Fc - ECART_FC_VELO_BPM,
  };
}

/** Types de zones qui existent pour un sport. Natation : aucune zone (docs/SPEC.md). */
export function typesZonePourSport(sport: Sport): TypeZone[] {
  switch (sport) {
    case "course":
      return ["fc", "allure"];
    case "trail":
    case "randonnee":
      return ["fc"];
    case "velo":
      return ["fc", "puissance"];
    case "natation":
      return [];
  }
}

/**
 * Toutes les zones d'un sport à partir de ses seuils. Un type de zone est omis
 * si un seuil nécessaire manque. fcEstimee marque les zones FC « estimées ».
 */
export function calculerZones(
  sport: Sport,
  seuil: ValeursSeuil,
  options: { fcEstimee?: boolean } = {},
): Zone[] {
  const zones: Zone[] = [];
  const types = typesZonePourSport(sport);
  if (types.includes("fc") && seuil.lt1Fc && seuil.lt2Fc && seuil.fcMax) {
    zones.push(...zonesFc(seuil.lt1Fc, seuil.lt2Fc, seuil.fcMax, options.fcEstimee ?? false));
  }
  if (types.includes("allure") && seuil.lt1Kmh && seuil.lt2Kmh) {
    zones.push(...zonesAllure(seuil.lt1Kmh, seuil.lt2Kmh));
  }
  if (types.includes("puissance") && seuil.ftpW) {
    zones.push(...zonesPuissance(seuil.ftpW));
  }
  return zones;
}

/** Zones d'un type, triées de Z1 à Z5. */
export function zonesDuType(zones: readonly Zone[], type: TypeZone): Zone[] {
  return zones.filter((z) => z.type === type).sort((a, b) => a.numero - b.numero);
}

/**
 * Ajuste une borne à la main et recolle la zone voisine pour garder des zones
 * contiguës : +1 / −1 pour bpm et W, même valeur pour km/h. Renvoie une copie.
 */
export function ajusterBorne(
  zones: readonly Zone[],
  type: TypeZone,
  numero: NumeroZone,
  borne: "min" | "max",
  valeur: number,
): Zone[] {
  const v = estEntier(type) ? Math.round(valeur) : arrondi2(valeur);
  const pas = estEntier(type) ? 1 : 0;
  return zones.map((z) => {
    if (z.type !== type) return z;
    if (z.numero === numero) return { ...z, [borne]: v };
    if (borne === "max" && z.numero === numero + 1 && z.min !== null) {
      return { ...z, min: arrondi2(v + pas) };
    }
    if (borne === "min" && z.numero === numero - 1 && z.max !== null) {
      return { ...z, max: arrondi2(v - pas) };
    }
    return z;
  });
}

const NOMS_TYPE: Record<TypeZone, string> = {
  fc: "FC",
  allure: "allure",
  puissance: "puissance",
};

/** Vérifie les zones avant l'enregistrement. Renvoie la liste des problèmes (vide = valide). */
export function validerZones(zones: readonly Zone[]): string[] {
  const erreurs: string[] = [];
  for (const type of TYPES_ZONE) {
    const liste = zonesDuType(zones, type);
    if (liste.length === 0) continue;
    const nom = NOMS_TYPE[type];
    if (liste.length !== 5 || liste.some((z, i) => z.numero !== i + 1)) {
      erreurs.push(`Zones ${nom} : il faut exactement Z1 à Z5.`);
      continue;
    }
    const pas = estEntier(type) ? 1 : 0;
    liste.forEach((z, i) => {
      const ouvertBas = i === 0 && type !== "fc";
      const ouvertHaut = i === 4 && type !== "fc";
      if ((z.min === null && !ouvertBas) || (z.max === null && !ouvertHaut)) {
        erreurs.push(`Zones ${nom} : Z${z.numero} doit avoir ses deux bornes.`);
        return;
      }
      for (const b of [z.min, z.max]) {
        if (b !== null && (!Number.isFinite(b) || b <= 0)) {
          erreurs.push(`Zones ${nom} : Z${z.numero} a une borne invalide.`);
          return;
        }
      }
      if (z.min !== null && z.max !== null && z.min > z.max) {
        erreurs.push(`Zones ${nom} : Z${z.numero} a un minimum plus grand que son maximum.`);
      }
      const suivante = liste[i + 1];
      if (suivante && z.max !== null && suivante.min !== null) {
        if (Math.abs(suivante.min - (z.max + pas)) > 1e-9) {
          erreurs.push(
            `Zones ${nom} : Z${suivante.numero} doit commencer juste après la fin de Z${z.numero}.`,
          );
        }
      }
    });
  }
  return erreurs;
}
