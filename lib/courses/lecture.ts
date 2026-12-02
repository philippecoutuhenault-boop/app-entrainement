import "server-only";

import type { CourseAVenir } from "@/lib/courses/compte-a-rebours";
import { creerClientServeur } from "@/lib/supabase/server";

interface Ligne {
  nom: string;
  date: string;
  date_approximative: boolean;
  priorite: "A" | "B" | "C";
  objectif: string | null;
}

/** Courses de l'utilisateur connecté à partir de ce jour (AAAA-MM-JJ), la plus proche en premier. */
export async function lireCoursesAVenir(aPartirDu: string): Promise<CourseAVenir[]> {
  const supabase = await creerClientServeur();
  const { data, error } = await supabase
    .from("races")
    .select("nom, date, date_approximative, priorite, objectif")
    .gte("date", aPartirDu)
    .order("date", { ascending: true })
    .returns<Ligne[]>();
  if (error) throw new Error(`Lecture des courses impossible : ${error.message}`);
  return (data ?? []).map((l) => ({
    nom: l.nom,
    date: l.date,
    dateApproximative: l.date_approximative,
    priorite: l.priorite,
    objectif: l.objectif,
  }));
}
