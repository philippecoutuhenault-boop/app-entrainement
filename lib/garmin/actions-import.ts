"use server";

import { revalidatePath } from "next/cache";
import { exigerUtilisateur } from "@/lib/auth/session";
import { ErreurImport, type EtatImport } from "@/lib/garmin/import-historique";
import {
  annulerImportGarmin,
  avancerImportGarmin,
  demarrerImportGarmin,
} from "@/lib/garmin/import-historique.server";

export type ReponseImport = { ok: true; etat: EtatImport | null } | { ok: false; message: string };

async function executer(action: () => Promise<EtatImport | null>, libelle: string): Promise<ReponseImport> {
  await exigerUtilisateur();
  try {
    const etat = await action();
    revalidatePath("/", "layout");
    return { ok: true, etat };
  } catch (e) {
    if (e instanceof ErreurImport) return { ok: false, message: e.message };
    console.error(`Import de l'historique Garmin (${libelle}) : échec`, e);
    return { ok: false, message: "Import impossible pour le moment. Réessaie." };
  }
}

/** Lance un nouvel import depuis la date choisie. */
export async function demarrerImportHistorique(dateDebut: string): Promise<ReponseImport> {
  return executer(() => demarrerImportGarmin(String(dateDebut)), "démarrer");
}

/** Traite des tranches pendant au plus 40 s, puis rend l'état. */
export async function avancerImportHistorique(): Promise<ReponseImport> {
  return executer(() => avancerImportGarmin(), "avancer");
}

export async function annulerImportHistorique(): Promise<ReponseImport> {
  return executer(() => annulerImportGarmin(), "annuler");
}
