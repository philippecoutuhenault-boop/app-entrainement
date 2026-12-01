import "server-only";

import { ErreurGarmin } from "@/lib/garmin/erreur";

/** Clé API personnelle Garmin : secret côté serveur, jamais NEXT_PUBLIC_. */
export function lireCleGarmin(): string {
  const cle = process.env.GARMIN_API_KEY?.trim();
  if (!cle) {
    throw new ErreurGarmin("Variable manquante : GARMIN_API_KEY (voir .env.example).");
  }
  return cle;
}
