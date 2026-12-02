import { ErreurGarmin, estRefus, MESSAGE_CLE_REFUSEE } from "@/lib/garmin/erreur";
import { BASE_GARMIN, HOTE_GARMIN, type Fetch, type GestionnaireJeton } from "@/lib/garmin/jeton";

const DELAI_MS = 30_000;
const ACCEPT_JSON = "application/json";
const ACCEPT_FICHIER = "application/zip, application/x-zip-compressed, application/octet-stream";

export type CorpsReponse =
  | { type: "vide" }
  | { type: "json"; valeur: unknown }
  | { type: "texte"; valeur: string }
  | { type: "binaire"; base64: string; taille: number };

/** Ce que le navigateur peut voir d'un appel : jamais le jeton ni les en-têtes envoyés. */
export interface ResultatAppel {
  pointAcces: string;
  statut: number;
  typeContenu: string | null;
  corps: CorpsReponse;
  /** Message lisible quand Garmin refuse la clé (401 après une nouvelle demande de jeton). */
  message?: string;
  /** Erreur 429 : délai demandé par Garmin (en-tête Retry-After), en secondes. */
  reessayerApresS?: number;
}

export interface OptionsAppel {
  /** Fichier attendu (ex. .FIT zippé) plutôt que du JSON. */
  fichier?: boolean;
}

export interface ClientGarmin {
  appeler(chemin: string, options?: OptionsAppel): Promise<ResultatAppel>;
}

/** URL complète d'un chemin, en refusant tout autre hôte que l'API Garmin. */
export function urlGarmin(chemin: string): string {
  if (!chemin.startsWith("/") || chemin.startsWith("//")) {
    throw new ErreurGarmin("Le chemin doit commencer par « / ».");
  }
  const url = new URL(chemin, BASE_GARMIN);
  if (url.host !== HOTE_GARMIN || url.protocol !== "https:") {
    throw new ErreurGarmin(`Seul l'hôte ${HOTE_GARMIN} est permis.`);
  }
  return url.toString();
}

/**
 * En-tête Retry-After : un nombre de secondes ou une date HTTP. undefined s'il
 * est absent ou illisible.
 */
export function lireRetryAfter(valeur: string | null, maintenant: Date = new Date()): number | undefined {
  if (valeur === null) return undefined;
  const texte = valeur.trim();
  if (/^\d+$/.test(texte)) return Number(texte);
  const date = Date.parse(texte);
  if (Number.isNaN(date)) return undefined;
  return Math.max(0, Math.ceil((date - maintenant.getTime()) / 1000));
}

function estTypeTexte(type: string): boolean {
  return /^text\/|json|xml|javascript/i.test(type);
}

async function lireCorps(reponse: Response, typeContenu: string): Promise<CorpsReponse> {
  const octets = new Uint8Array(await reponse.arrayBuffer());
  if (octets.length === 0) return { type: "vide" };
  if (typeContenu && !estTypeTexte(typeContenu)) {
    return { type: "binaire", base64: Buffer.from(octets).toString("base64"), taille: octets.length };
  }
  const texte = new TextDecoder().decode(octets);
  try {
    return { type: "json", valeur: JSON.parse(texte) as unknown };
  } catch {
    return { type: "texte", valeur: texte };
  }
}

/**
 * Appels GET à l'API personnelle Garmin avec le jeton du serveur.
 * Un 401 vide le jeton et réessaie une fois avec un jeton neuf.
 * Les autres codes HTTP sont renvoyés tels quels (utile au diagnostic).
 */
export function creerClientGarmin(options: { jeton: GestionnaireJeton; fetch?: Fetch }): ClientGarmin {
  const fetchFn = options.fetch ?? fetch;

  async function unAppel(url: string, accept: string): Promise<Response> {
    const jeton = await options.jeton.obtenir();
    try {
      return await fetchFn(url, {
        method: "GET",
        headers: { Authorization: `Bearer ${jeton}`, Accept: accept },
        cache: "no-store",
        signal: AbortSignal.timeout(DELAI_MS),
      });
    } catch {
      throw new ErreurGarmin("Garmin injoignable. Réessaie plus tard.");
    }
  }

  return {
    async appeler(chemin, { fichier = false } = {}) {
      const url = urlGarmin(chemin);
      const accept = fichier ? ACCEPT_FICHIER : ACCEPT_JSON;
      let reponse = await unAppel(url, accept);
      if (estRefus(reponse.status)) {
        options.jeton.oublier();
        reponse = await unAppel(url, accept);
      }
      const typeContenu = reponse.headers.get("content-type");
      const resultat: ResultatAppel = {
        pointAcces: url,
        statut: reponse.status,
        typeContenu,
        corps: await lireCorps(reponse, typeContenu ?? ""),
      };
      if (reponse.status === 401) resultat.message = MESSAGE_CLE_REFUSEE;
      if (reponse.status === 429) {
        const delai = lireRetryAfter(reponse.headers.get("retry-after"));
        if (delai !== undefined) resultat.reessayerApresS = delai;
      }
      return resultat;
    },
  };
}
