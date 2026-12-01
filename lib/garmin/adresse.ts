import { HOTE_GARMIN } from "@/lib/garmin/jeton";

export type AdresseLue = { ok: true; chemin: string } | { ok: false; erreur: string };

/**
 * Adresse saisie à la main dans le diagnostic : un chemin (« /hrv-service/… »)
 * ou une URL complète, mais seulement sur l'hôte de l'API Garmin. Le jeton
 * n'est ainsi jamais envoyé ailleurs. Renvoie le chemin avec sa requête.
 */
export function lireAdresse(saisie: string): AdresseLue {
  const texte = saisie.trim();
  if (!texte) return { ok: false, erreur: "Entre une adresse." };
  if (/\s/.test(texte)) return { ok: false, erreur: "L'adresse ne doit pas contenir d'espace." };

  let url: URL;
  try {
    if (texte.startsWith("/") && !texte.startsWith("//")) {
      url = new URL(texte, `https://${HOTE_GARMIN}`);
    } else {
      url = new URL(texte);
    }
  } catch {
    return { ok: false, erreur: "Adresse illisible. Exemple : /hrv-service/hrv/daily/2026-11-29/2026-12-01" };
  }

  if (url.protocol !== "https:" || url.host !== HOTE_GARMIN || url.username || url.password) {
    return { ok: false, erreur: `Seules les adresses https://${HOTE_GARMIN} sont permises.` };
  }
  // new URL() résout « .. » (même encodé) sans quitter l'hôte; on refuse
  // tout de même les formes encodées, signe d'une adresse fabriquée.
  if (/%2e|%2f|%5c/i.test(texte.split("?")[0]!)) {
    return { ok: false, erreur: "Chemin refusé." };
  }
  return { ok: true, chemin: `${url.pathname}${url.search}` };
}
