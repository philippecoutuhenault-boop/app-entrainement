/**
 * État de la dernière synchro Garmin, gardé dans app_metadata du compte
 * Supabase (modifiable par la clé secrète seulement). Pur : lecture validée et
 * textes affichés.
 */
import { dateLocale, estDateValide } from "@/lib/dates";
import { formaterHeure } from "@/lib/format";
import { MESSAGE_CLE_REFUSEE } from "@/lib/garmin/erreur";
import type { ResultatSynchro } from "@/lib/garmin/synchro";

/** Clé du champ dans app_metadata. */
export const CHAMP_SYNCHRO = "garmin_synchro";

type Objet = Record<string, unknown>;
const estObjet = (v: unknown): v is Objet => typeof v === "object" && v !== null && !Array.isArray(v);
const entier = (v: unknown): number => (typeof v === "number" && Number.isInteger(v) && v >= 0 ? v : 0);
const instant = (v: unknown): string | null =>
  typeof v === "string" && !Number.isNaN(new Date(v).getTime()) ? v : null;

/** Résultat lu dans les métadonnées, ou null s'il n'y a pas encore eu de synchro. */
export function lireResultatSynchro(metadonnees: Objet | null | undefined): ResultatSynchro | null {
  const r = metadonnees?.[CHAMP_SYNCHRO];
  if (!estObjet(r)) return null;
  const debut = instant(r.debut);
  if (!debut) return null;
  const periode = estObjet(r.periode) ? r.periode : {};
  const activites = estObjet(r.activites) ? r.activites : {};
  const journees = estObjet(r.journees) ? r.journees : {};
  const pd = typeof periode.debut === "string" && estDateValide(periode.debut) ? periode.debut : "";
  const pf = typeof periode.fin === "string" && estDateValide(periode.fin) ? periode.fin : "";
  return {
    debut,
    fin: instant(r.fin) ?? debut,
    declencheur: r.declencheur === "manuel" ? "manuel" : "cron",
    periode: { debut: pd, fin: pf },
    activites: {
      ajoutees: entier(activites.ajoutees),
      doublons: entier(activites.doublons),
      dejaSynchronisees: entier(activites.dejaSynchronisees),
    },
    journees: { ajoutees: entier(journees.ajoutees), misesAJour: entier(journees.misesAJour) },
    erreurs: Array.isArray(r.erreurs) ? r.erreurs.filter((e): e is string => typeof e === "string") : [],
    cleRefusee: r.cleRefusee === true,
  };
}

export type StatutSynchro = "ok" | "partielle" | "cle-refusee";

export function statutSynchro(r: ResultatSynchro): StatutSynchro {
  if (r.cleRefusee) return "cle-refusee";
  return r.erreurs.length > 0 ? "partielle" : "ok";
}

export const LIBELLES_STATUT: Record<StatutSynchro, string> = {
  ok: "Réussie",
  partielle: "Terminée avec des erreurs",
  "cle-refusee": MESSAGE_CLE_REFUSEE,
};

const pluriel = (n: number, mot: string, motPluriel = `${mot}s`) => `${n} ${n > 1 ? motPluriel : mot}`;

/** « 2026-12-01, 06 h 03 » (heure de Toronto). */
export function formaterMoment(iso: string): string {
  const d = new Date(iso);
  return `${dateLocale(d)}, ${formaterHeure(d)}`;
}

/** Résumé d'une ligne, ex. « 1 activité ajoutée, 3 journées ajoutées ». */
export function resumeSynchro(r: ResultatSynchro): string {
  if (r.cleRefusee) return MESSAGE_CLE_REFUSEE;
  const a = r.activites;
  const j = r.journees;
  const parties = [
    `${pluriel(a.ajoutees, "activité ajoutée", "activités ajoutées")}`,
    a.doublons > 0 ? `${pluriel(a.doublons, "doublon ignoré", "doublons ignorés")}` : null,
    `${pluriel(j.ajoutees, "journée ajoutée", "journées ajoutées")}`,
    j.misesAJour > 0 ? `${pluriel(j.misesAJour, "journée mise à jour", "journées mises à jour")}` : null,
    r.erreurs.length > 0 ? pluriel(r.erreurs.length, "erreur") : null,
  ];
  return parties.filter(Boolean).join(", ");
}
