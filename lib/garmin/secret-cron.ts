/**
 * Vérification de l'appel Vercel Cron : Vercel envoie
 * « Authorization: Bearer <CRON_SECRET> ». Comparaison à temps constant.
 */
import { createHash, timingSafeEqual } from "node:crypto";

export type VerificationCron = "ok" | "non-configure" | "refuse";

const empreinte = (texte: string) => createHash("sha256").update(texte).digest();

export function verifierSecretCron(autorisation: string | null, secret: string | undefined): VerificationCron {
  const attendu = secret?.trim();
  if (!attendu) return "non-configure";
  if (!autorisation) return "refuse";
  return timingSafeEqual(empreinte(autorisation), empreinte(`Bearer ${attendu}`)) ? "ok" : "refuse";
}
