import type { Fetch } from "@/lib/garmin/jeton";

export interface AppelSimule {
  url: string;
  methode: string;
  entetes: Record<string, string>;
}

type Reponse = Response | (() => Response) | Error;

/** fetch simulé : renvoie les réponses dans l'ordre et note chaque appel. */
export function fetchSimule(reponses: Reponse[]) {
  const appels: AppelSimule[] = [];
  const file = [...reponses];
  const fn = (async (entree: string | URL | Request, init?: RequestInit) => {
    appels.push({
      url: String(entree),
      methode: init?.method ?? "GET",
      entetes: Object.fromEntries(new Headers(init?.headers).entries()),
    });
    const suivante = file.shift();
    if (!suivante) throw new Error("Aucune réponse simulée restante");
    if (suivante instanceof Error) throw suivante;
    return typeof suivante === "function" ? suivante() : suivante;
  }) as Fetch;
  return { fetch: fn, appels };
}

/** JWT non signé avec une expiration (secondes epoch). */
export function jwt(exp: number): string {
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  return `${b64({ alg: "none" })}.${b64({ exp })}.signature`;
}
