/**
 * Choix de la liaison manuelle : séances prévues proposées pour une activité,
 * et activités proposées pour une séance. Pur, sans accès à la base.
 */
import { ajouterJours, dateLocale } from "@/lib/dates";
import { libelleSport, type SousSport, type SportActivite } from "@/lib/fit/sport";
import { formaterDureeHeures, formaterHeure } from "@/lib/format";
import { familleSport, type Liaison } from "@/lib/metrics/liaison";

/** Jours proposés de chaque côté du jour de l'élément. */
export const JOURS_AUTOUR = 3;

export function periodeAutour(jour: string): { debut: string; fin: string } {
  return { debut: ajouterJours(jour, -JOURS_AUTOUR), fin: ajouterJours(jour, JOURS_AUTOUR) };
}

export interface SeanceOption {
  id: string;
  date: string;
  ordre: number;
  titre: string;
  sport: SportActivite;
  dureeS: number | null;
}

export interface ActiviteOption {
  id: string;
  debut: Date;
  sport: SportActivite;
  sousSport: SousSport | null;
  dureeS: number;
  seanceId: string | null;
  liaison: Liaison | null;
}

/** Élément affiché dans le choix : libellé, et note s'il est déjà lié ailleurs. */
export interface OptionLiaison {
  id: string;
  libelle: string;
  note: string | null;
}

export function libelleSeance(s: SeanceOption): string {
  const duree = s.dureeS ? ` · ${formaterDureeHeures(s.dureeS)}` : "";
  return `${s.date} · ${s.titre} (${libelleSport(s.sport, null)}${duree})`;
}

export function libelleActivite(a: Pick<ActiviteOption, "debut" | "sport" | "sousSport" | "dureeS">): string {
  return `${dateLocale(a.debut)} à ${formaterHeure(a.debut)} · ${libelleSport(a.sport, a.sousSport)} · ${formaterDureeHeures(a.dureeS)}`;
}

/** État de la liaison affiché dans le détail d'une activité ou d'une séance. */
export interface EtatLiaison {
  /** Élément lié (séance pour une activité, activité pour une séance), ou null. */
  liee: { id: string; libelle: string; lien: string } | null;
  liaison: Liaison | null;
  /** Lien vers la page de comparaison, si l'élément est lié. */
  comparaison: string | null;
  options: OptionLiaison[];
}

/** Texte neutre de l'origine du lien. */
export function texteLiaison(liaison: Liaison | null): string {
  return liaison === "manuel" ? "liée à la main" : "liée automatiquement";
}

/**
 * Séances proposées pour une activité : même jour d'abord, puis par écart de
 * date; même famille de sport d'abord. La séance déjà liée à l'activité est
 * exclue; une séance liée à une autre activité porte une note (la choisir
 * déplace le lien).
 */
export function optionsSeances(
  activite: { jour: string; sport: SportActivite; seanceId: string | null },
  seances: readonly SeanceOption[],
  occupeesPar: ReadonlyMap<string, string>,
): OptionLiaison[] {
  const famille = familleSport(activite.sport);
  const ecart = (d: string) => Math.abs(Date.parse(d) - Date.parse(activite.jour));
  return seances
    .filter((s) => s.id !== activite.seanceId)
    .sort(
      (a, b) =>
        ecart(a.date) - ecart(b.date) ||
        Number(familleSport(b.sport) === famille) - Number(familleSport(a.sport) === famille) ||
        a.date.localeCompare(b.date) ||
        a.ordre - b.ordre,
    )
    .map((s) => {
      const autre = occupeesPar.get(s.id);
      return { id: s.id, libelle: libelleSeance(s), note: autre ? `liée à ${autre}` : null };
    });
}

/**
 * Activités proposées pour une séance : même jour d'abord, même famille d'abord.
 * L'activité déjà liée à la séance est exclue; une activité liée à une autre
 * séance porte une note.
 */
export function optionsActivites(
  seance: { id: string; date: string; sport: SportActivite },
  activites: readonly ActiviteOption[],
  titresSeances: ReadonlyMap<string, string>,
): OptionLiaison[] {
  const famille = familleSport(seance.sport);
  const ecart = (a: ActiviteOption) => Math.abs(Date.parse(dateLocale(a.debut)) - Date.parse(seance.date));
  return activites
    .filter((a) => a.seanceId !== seance.id)
    .sort(
      (a, b) =>
        ecart(a) - ecart(b) ||
        Number(familleSport(b.sport) === famille) - Number(familleSport(a.sport) === famille) ||
        a.debut.getTime() - b.debut.getTime(),
    )
    .map((a) => {
      const autre = a.seanceId ? (titresSeances.get(a.seanceId) ?? "une autre séance") : null;
      return { id: a.id, libelle: libelleActivite(a), note: autre ? `liée à « ${autre} »` : null };
    });
}
