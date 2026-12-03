/**
 * Projection de la forme (CTL), de la fatigue (ATL) et de la fraîcheur (TSB)
 * à partir des séances planifiées. Pur, sans accès à la base.
 *
 * La projection repart des dernières valeurs réelles (daily_metrics, total) et
 * applique les équations de forme.ts jour par jour, jusqu'à aujourd'hui + N
 * jours, avec 0 les jours sans séance planifiée.
 *
 * Aujourd'hui (J0) : la charge réelle du jour (activités déjà faites) plus la
 * charge prévue des séances d'aujourd'hui qui ne sont pas encore liées à une
 * activité. Une séance liée compte par sa charge réelle, jamais deux fois.
 * Les jours passés sans valeur réelle (daily_metrics pas encore prolongée)
 * comptent 0.
 */
import { ajouterJours } from "@/lib/dates";
import { jourSuivant, type DepartForme, type Forme } from "@/lib/metrics/charge/forme";

/** Une ligne réelle de daily_metrics (sport total). */
export interface FormeReelle extends Forme {
  /** AAAA-MM-JJ */
  date: string;
  /** Charge connue du jour. */
  charge: number;
}

/** Séance planifiée (charge estimée) pour la projection. */
export interface SeanceProjetee {
  /** AAAA-MM-JJ */
  date: string;
  /** Charge estimée (unité TSS); null = inconnue, comptée 0. */
  charge: number | null;
  /** Vraie si une activité est déjà liée à cette séance : sa charge réelle compte déjà. */
  liee: boolean;
}

export interface PointProjete extends Forme {
  date: string;
  /** Charge utilisée ce jour-là. */
  charge: number;
}

export interface Projection {
  /** Jours projetés, du premier jour sans valeur réelle complète jusqu'à aujourd'hui + jours. */
  points: PointProjete[];
  /** Valeurs réelles de départ (la veille du premier point), ou null si aucune. */
  depart: (DepartForme & { date: string }) | null;
  /** Séances non liées comptées à 0 faute de charge estimée. */
  seancesSansCharge: number;
}

export const JOURS_PROJECTION = 14;

/** Charge prévue par jour : séances non liées seulement (une charge inconnue compte 0). */
export function chargesPrevuesParJour(seances: readonly SeanceProjetee[]): {
  parJour: Map<string, number>;
  sansCharge: Map<string, number>;
} {
  const parJour = new Map<string, number>();
  const sansCharge = new Map<string, number>();
  for (const s of seances) {
    if (s.liee) continue;
    if (s.charge === null) sansCharge.set(s.date, (sansCharge.get(s.date) ?? 0) + 1);
    else parJour.set(s.date, (parJour.get(s.date) ?? 0) + s.charge);
  }
  return { parJour, sansCharge };
}

/**
 * @param reel lignes réelles (total), dans n'importe quel ordre
 * @param seances séances planifiées (au moins d'aujourd'hui à aujourd'hui + jours)
 * @param aujourdhui AAAA-MM-JJ (Toronto)
 */
export function projeterForme(
  reel: readonly FormeReelle[],
  seances: readonly SeanceProjetee[],
  aujourdhui: string,
  jours: number = JOURS_PROJECTION,
): Projection {
  const tries = reel.filter((r) => r.date <= aujourdhui).sort((a, b) => a.date.localeCompare(b.date));
  const parDate = new Map(tries.map((r) => [r.date, r]));
  const { parJour, sansCharge } = chargesPrevuesParJour(seances);
  const fin = ajouterJours(aujourdhui, jours);

  // Aujourd'hui est toujours recalculé (charge réelle + prévue non liée) à partir de la veille.
  const derniere = tries[tries.length - 1];
  let depart: Projection["depart"];
  let premier: string;
  if (!derniere) {
    depart = null;
    premier = aujourdhui;
  } else if (derniere.date === aujourdhui) {
    const veille = parDate.get(ajouterJours(aujourdhui, -1));
    depart = veille ? { date: veille.date, ctl: veille.ctl, atl: veille.atl } : null;
    premier = aujourdhui;
  } else {
    depart = { date: derniere.date, ctl: derniere.ctl, atl: derniere.atl };
    premier = ajouterJours(derniere.date, 1);
  }

  const points: PointProjete[] = [];
  let veille: DepartForme = depart ?? { ctl: 0, atl: 0 };
  let seancesSansCharge = 0;
  for (let d = premier; d <= fin; d = ajouterJours(d, 1)) {
    let charge = 0;
    if (d === aujourdhui) charge = (parDate.get(d)?.charge ?? 0) + (parJour.get(d) ?? 0);
    else if (d > aujourdhui) charge = parJour.get(d) ?? 0;
    if (d >= aujourdhui) seancesSansCharge += sansCharge.get(d) ?? 0;
    const f = jourSuivant(veille, charge);
    points.push({ date: d, charge, ...f });
    veille = f;
  }
  return { points, depart, seancesSansCharge };
}
