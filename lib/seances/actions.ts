"use server";

import { revalidatePath } from "next/cache";
import { exigerUtilisateur } from "@/lib/auth/session";
import { aujourdhui, debutSemaine, estDateValide, ajouterJours } from "@/lib/dates";
import { sportDesSeuils, SPORTS_ACTIVITE, type SportActivite } from "@/lib/fit/sport";
import { estimerSeance } from "@/lib/metrics/seance-estimee";
import { copieModele, copiesSemaine, seanceDepuisModele, valeursPrevues, type SeanceACreer } from "@/lib/seances/operations";
import { lireModele, lireSeancesPrevues } from "@/lib/seances/lecture";
import { UUID, validerDonneesSeance, ordreSuivant, type ModeleSeance } from "@/lib/seances/types";
import type { ZonesParType } from "@/lib/seuils/types";
import { getZonesAt } from "@/lib/seuils/zones-a-date";
import { creerClientServeur } from "@/lib/supabase/server";
import { estTypeSeance } from "@/lib/theme/palette";

export type Resultat = { ok: true; id?: string; nb?: number } | { ok: false; message: string };

type Client = Awaited<ReturnType<typeof creerClientServeur>>;

const ECHEC = "Enregistrement impossible pour le moment. Réessaie.";

function echec(contexte: string, error: { message: string; code?: string }): Resultat {
  console.error(`${contexte} : échec`, error.code, error.message);
  return { ok: false, message: ECHEC };
}

function rafraichir() {
  revalidatePath("/calendrier", "layout");
  revalidatePath("/seances-types", "layout");
}

async function zonesA(client: Client, sport: SportActivite, date: string): Promise<ZonesParType | null> {
  const s = sportDesSeuils(sport);
  if (!s) return null;
  return (await getZonesAt(s, date, client))?.zones ?? null;
}

/** Zones en vigueur pour un sport à une date (éditeur : estimation en direct). */
export async function zonesPour(sport: string, date: string): Promise<ZonesParType | null> {
  await exigerUtilisateur();
  if (!(SPORTS_ACTIVITE as readonly string[]).includes(sport) || !estDateValide(date)) return null;
  return zonesA(await creerClientServeur(), sport as SportActivite, date);
}

const ligneSeance = (s: SeanceACreer) => ({
  date: s.date,
  ordre: s.ordre,
  titre: s.titre,
  sport: s.sport,
  sous_sport: s.sousSport,
  type: s.type,
  template_id: s.templateId,
  structure: s.structure,
  duree_prevue_s: s.dureeS,
  distance_prevue_m: s.distanceM,
  denivele_prevu_m: s.deniveleM,
  notes: s.notes,
});

const ligneModele = (m: Omit<ModeleSeance, "id">) => ({
  nom: m.nom,
  sport: m.sport,
  sous_sport: m.sousSport,
  type: m.type,
  structure: m.structure,
  duree_s: m.dureeS,
  distance_m: m.distanceM,
  denivele_pos_m: m.deniveleM,
  notes: m.notes,
  tags: m.tags,
});

/* ---------- Séances prévues ---------- */

/** Crée (id absent) ou modifie une séance prévue. Durée et distance recalculées avec les zones à la date. */
export async function enregistrerSeancePrevue(id: string | null, brut: unknown): Promise<Resultat> {
  await exigerUtilisateur();
  if (id !== null && !UUID.test(id)) return { ok: false, message: "Séance introuvable." };
  const v = validerDonneesSeance(brut, "prevue");
  if (!v.ok) return v;
  const d = v.donnees;
  const date = d.date!;

  const supabase = await creerClientServeur();
  const est = estimerSeance(d.structure, await zonesA(supabase, d.sport, date), d);
  const valeurs = valeursPrevues(d, est);
  const ligne = {
    date,
    titre: d.titre,
    sport: d.sport,
    sous_sport: d.sousSport,
    type: d.type,
    structure: d.structure,
    duree_prevue_s: valeurs.dureeS,
    distance_prevue_m: valeurs.distanceM,
    denivele_prevu_m: valeurs.deniveleM,
    notes: d.notes,
  };

  if (id === null) {
    const ordre = ordreSuivant(await lireSeancesPrevues(date, date, supabase), date);
    const { data, error } = await supabase
      .from("planned_workouts")
      .insert({ ...ligne, ordre })
      .select("id")
      .single<{ id: string }>();
    if (error) return echec("Séance prévue (ajout)", error);
    rafraichir();
    return { ok: true, id: data.id };
  }
  const { error, count } = await supabase.from("planned_workouts").update(ligne, { count: "exact" }).eq("id", id);
  if (error) return echec("Séance prévue (modification)", error);
  if (count === 0) return { ok: false, message: "Séance introuvable." };
  rafraichir();
  return { ok: true, id };
}

export async function supprimerSeancePrevue(id: string): Promise<Resultat> {
  await exigerUtilisateur();
  if (!UUID.test(id)) return { ok: false, message: "Séance introuvable." };
  const supabase = await creerClientServeur();
  const { error } = await supabase.from("planned_workouts").delete().eq("id", id);
  if (error) return echec("Séance prévue (suppression)", error);
  rafraichir();
  return { ok: true };
}

/** Déplace une séance prévue à une autre date (placée en dernier ce jour-là). */
export async function deplacerSeancePrevue(id: string, date: string): Promise<Resultat> {
  await exigerUtilisateur();
  if (!UUID.test(id) || !estDateValide(date)) return { ok: false, message: "Déplacement invalide." };
  const supabase = await creerClientServeur();
  const ordre = ordreSuivant(await lireSeancesPrevues(date, date, supabase), date);
  const { error, count } = await supabase.from("planned_workouts").update({ date, ordre }, { count: "exact" }).eq("id", id);
  if (error) return echec("Séance prévue (déplacement)", error);
  if (count === 0) return { ok: false, message: "Séance introuvable." };
  rafraichir();
  return { ok: true, id };
}

/** Copie toutes les séances prévues d'une semaine dans une autre (sans rien remplacer). */
export async function copierSemaine(lundiSource: string, lundiCible: string): Promise<Resultat> {
  await exigerUtilisateur();
  if (!estDateValide(lundiSource) || !estDateValide(lundiCible)) return { ok: false, message: "Semaine invalide." };
  const de = debutSemaine(lundiSource);
  const vers = debutSemaine(lundiCible);
  if (de === vers) return { ok: false, message: "Choisis une autre semaine que celle copiée." };
  const supabase = await creerClientServeur();
  const [source, cible] = await Promise.all([
    lireSeancesPrevues(de, ajouterJours(de, 6), supabase),
    lireSeancesPrevues(vers, ajouterJours(vers, 6), supabase),
  ]);
  const copies = copiesSemaine(source, cible, de, vers);
  if (copies.length === 0) return { ok: false, message: "La semaine copiée n'a aucune séance prévue." };
  const { error } = await supabase.from("planned_workouts").insert(copies.map(ligneSeance));
  if (error) return echec("Copie de semaine", error);
  rafraichir();
  return { ok: true, nb: copies.length };
}

/** Crée une séance prévue à partir d'une séance type (glisser-déposer ou bouton). */
export async function creerDepuisModele(modeleId: string, date: string): Promise<Resultat> {
  await exigerUtilisateur();
  if (!estDateValide(date)) return { ok: false, message: "Date invalide." };
  const supabase = await creerClientServeur();
  const modele = await lireModele(modeleId, supabase);
  if (!modele) return { ok: false, message: "Séance type introuvable." };
  const ordre = ordreSuivant(await lireSeancesPrevues(date, date, supabase), date);
  const seance = seanceDepuisModele(modele, date, ordre);
  // Durée et distance recalculées avec les zones en vigueur à cette date.
  if (seance.structure) {
    const est = estimerSeance(seance.structure, await zonesA(supabase, seance.sport, date), seance);
    Object.assign(seance, valeursPrevues({ ...seance, structure: seance.structure }, est));
  }
  const { data, error } = await supabase.from("planned_workouts").insert(ligneSeance(seance)).select("id").single<{ id: string }>();
  if (error) return echec("Séance depuis un modèle", error);
  rafraichir();
  return { ok: true, id: data.id };
}

/* ---------- Séances types ---------- */

/** Crée (id absent) ou modifie une séance type; aussi « Enregistrer comme modèle » depuis l'éditeur. */
export async function enregistrerModele(id: string | null, brut: unknown): Promise<Resultat> {
  await exigerUtilisateur();
  if (id !== null && !UUID.test(id)) return { ok: false, message: "Séance type introuvable." };
  const v = validerDonneesSeance(brut, "modele");
  if (!v.ok) return v;
  const d = v.donnees;
  const supabase = await creerClientServeur();
  // Estimation avec les zones en vigueur aujourd'hui (recalculée à chaque séance prévue).
  const est = estimerSeance(d.structure, await zonesA(supabase, d.sport, aujourdhui()), d);
  const valeurs = valeursPrevues(d, est);
  const ligne = ligneModele({
    nom: d.titre,
    sport: d.sport,
    sousSport: d.sousSport,
    type: d.type,
    structure: d.structure,
    dureeS: valeurs.dureeS,
    distanceM: valeurs.distanceM,
    deniveleM: valeurs.deniveleM,
    notes: d.notes,
    tags: d.tags,
  });
  if (id === null) {
    const { data, error } = await supabase.from("workout_templates").insert(ligne).select("id").single<{ id: string }>();
    if (error) return echec("Séance type (ajout)", error);
    rafraichir();
    return { ok: true, id: data.id };
  }
  const { error, count } = await supabase.from("workout_templates").update(ligne, { count: "exact" }).eq("id", id);
  if (error) return echec("Séance type (modification)", error);
  if (count === 0) return { ok: false, message: "Séance type introuvable." };
  rafraichir();
  return { ok: true, id };
}

export async function dupliquerModele(id: string): Promise<Resultat> {
  await exigerUtilisateur();
  const supabase = await creerClientServeur();
  const modele = await lireModele(id, supabase);
  if (!modele) return { ok: false, message: "Séance type introuvable." };
  const { data, error } = await supabase
    .from("workout_templates")
    .insert(ligneModele(copieModele(modele)))
    .select("id")
    .single<{ id: string }>();
  if (error) return echec("Séance type (duplication)", error);
  rafraichir();
  return { ok: true, id: data.id };
}

export async function supprimerModele(id: string): Promise<Resultat> {
  await exigerUtilisateur();
  if (!UUID.test(id)) return { ok: false, message: "Séance type introuvable." };
  const supabase = await creerClientServeur();
  // Les séances prévues créées avec ce modèle restent (template_id vidé par la base).
  const { error } = await supabase.from("workout_templates").delete().eq("id", id);
  if (error) return echec("Séance type (suppression)", error);
  rafraichir();
  return { ok: true };
}

/* ---------- Activités réalisées ---------- */

/** Type d'une activité réalisée (modifiable à la main; vide = aucun type). */
export async function modifierTypeActivite(id: string, type: string | null): Promise<Resultat> {
  await exigerUtilisateur();
  if (!UUID.test(id)) return { ok: false, message: "Activité introuvable." };
  if (type !== null && !estTypeSeance(type)) return { ok: false, message: "Type de séance invalide." };
  const supabase = await creerClientServeur();
  const { error, count } = await supabase.from("activities").update({ type }, { count: "exact" }).eq("id", id);
  if (error) return echec("Type d'activité", error);
  if (count === 0) return { ok: false, message: "Activité introuvable." };
  revalidatePath(`/activites/${id}`);
  rafraichir();
  return { ok: true, id };
}
