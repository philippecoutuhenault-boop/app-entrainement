import { ErreurGarmin, estRefus, MESSAGE_CLE_REFUSEE } from "@/lib/garmin/erreur";

/** Hôte unique de l'API personnelle Garmin. */
export const HOTE_GARMIN = "personal.connectapi.garmin.com";
export const BASE_GARMIN = `https://${HOTE_GARMIN}`;
export const URL_JETON = `${BASE_GARMIN}/personalapitoken-service/personal-api/personal-api-key/token`;

/** Durée d'un jeton quand le JWT ne donne pas d'expiration lisible. */
const DUREE_JETON_MS = 24 * 60 * 60 * 1000;
/** On redemande un jeton quand il reste moins d'une heure. */
const MARGE_MS = 60 * 60 * 1000;
const DELAI_MS = 30_000;

export type Fetch = typeof fetch;

export interface OptionsJeton {
  /** Lit la clé au moment de la demande (variable d'environnement côté serveur). */
  lireCle: () => string;
  fetch?: Fetch;
  maintenant?: () => number;
}

export interface GestionnaireJeton {
  obtenir(): Promise<string>;
  oublier(): void;
}

/** Expiration (ms epoch) lue dans le champ exp de la charge d'un JWT, sans vérifier la signature. */
export function expirationJwt(jwt: string): number | null {
  const charge = jwt.split(".")[1];
  if (!charge) return null;
  try {
    const json = JSON.parse(Buffer.from(charge, "base64url").toString("utf8")) as { exp?: unknown };
    return typeof json.exp === "number" && Number.isFinite(json.exp) ? json.exp * 1000 : null;
  } catch {
    return null;
  }
}

/**
 * Jeton Garmin gardé en mémoire du serveur seulement. Pas de jeton de
 * rafraîchissement : quand il expire, on en redemande un avec la clé.
 */
export function creerGestionnaireJeton(options: OptionsJeton): GestionnaireJeton {
  const fetchFn = options.fetch ?? fetch;
  const maintenant = options.maintenant ?? Date.now;
  let cache: { jeton: string; expire: number } | null = null;
  let enCours: Promise<string> | null = null;

  async function demander(): Promise<string> {
    const cle = options.lireCle();
    let reponse: Response;
    try {
      reponse = await fetchFn(URL_JETON, {
        method: "POST",
        headers: { Authorization: `ApiKey ${cle}`, Accept: "*/*" },
        cache: "no-store",
        signal: AbortSignal.timeout(DELAI_MS),
      });
    } catch {
      throw new ErreurGarmin("Garmin injoignable pour obtenir un jeton. Réessaie plus tard.");
    }
    if (estRefus(reponse.status)) throw new ErreurGarmin(MESSAGE_CLE_REFUSEE, reponse.status);
    if (!reponse.ok) {
      throw new ErreurGarmin(`Garmin a refusé la demande de jeton (HTTP ${reponse.status}).`, reponse.status);
    }
    const jeton = (await reponse.text()).trim();
    if (!jeton) throw new ErreurGarmin("Garmin a renvoyé un jeton vide.", reponse.status);
    cache = { jeton, expire: expirationJwt(jeton) ?? maintenant() + DUREE_JETON_MS };
    return jeton;
  }

  return {
    obtenir() {
      if (cache && cache.expire - maintenant() > MARGE_MS) return Promise.resolve(cache.jeton);
      enCours ??= demander().finally(() => {
        enCours = null;
      });
      return enCours;
    },
    oublier() {
      cache = null;
    },
  };
}
