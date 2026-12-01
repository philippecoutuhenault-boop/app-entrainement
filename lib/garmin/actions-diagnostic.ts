"use server";

import { exigerUtilisateur } from "@/lib/auth/session";
import { aujourdhui } from "@/lib/dates";
import { lireAdresse } from "@/lib/garmin/adresse";
import type { ResultatAppel } from "@/lib/garmin/client";
import { ErreurGarmin } from "@/lib/garmin/erreur";
import {
  cheminsDiagnostic,
  POINTS_ACCES,
  troisDerniersJours,
  TYPES_DIAGNOSTIC,
  type TypeDiagnostic,
} from "@/lib/garmin/points-acces";
import { clientGarmin } from "@/lib/garmin/serveur";

export type ReponseDiagnostic =
  | { ok: true; resultats: ResultatAppel[] }
  | { ok: false; message: string };

function enErreur(e: unknown): ReponseDiagnostic {
  if (e instanceof ErreurGarmin) return { ok: false, message: e.message };
  console.error("Diagnostic Garmin : échec", e);
  return { ok: false, message: "Appel impossible pour le moment. Réessaie." };
}

/** Appelle les points d'accès d'un type de données (3 derniers jours). Lecture seule. */
export async function appelDiagnostic(type: TypeDiagnostic, idActivite?: string): Promise<ReponseDiagnostic> {
  await exigerUtilisateur();
  if (!TYPES_DIAGNOSTIC.includes(type)) return { ok: false, message: "Type de données inconnu." };

  let chemins: string[];
  try {
    chemins = cheminsDiagnostic(type, troisDerniersJours(aujourdhui()), idActivite?.trim());
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Paramètres invalides." };
  }

  try {
    const resultats: ResultatAppel[] = [];
    for (const chemin of chemins) {
      resultats.push(await clientGarmin.appeler(chemin, { fichier: POINTS_ACCES[type].fichier }));
    }
    return { ok: true, resultats };
  } catch (e) {
    return enErreur(e);
  }
}

/** Appelle une adresse saisie à la main (hôte de l'API Garmin seulement, GET). */
export async function appelAdresse(saisie: string): Promise<ReponseDiagnostic> {
  await exigerUtilisateur();
  const adresse = lireAdresse(String(saisie));
  if (!adresse.ok) return { ok: false, message: adresse.erreur };
  try {
    const fichier = adresse.chemin.startsWith("/download-service/");
    return { ok: true, resultats: [await clientGarmin.appeler(adresse.chemin, { fichier })] };
  } catch (e) {
    return enErreur(e);
  }
}
