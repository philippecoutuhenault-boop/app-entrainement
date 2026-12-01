import "server-only";

import { creerClientGarmin } from "@/lib/garmin/client";
import { lireCleGarmin } from "@/lib/garmin/env.server";
import { creerGestionnaireJeton } from "@/lib/garmin/jeton";

/**
 * Client Garmin unique du serveur. Le jeton vit dans la mémoire de cette
 * instance seulement : jamais en base, en cookie ni dans le navigateur.
 */
export const clientGarmin = creerClientGarmin({
  jeton: creerGestionnaireJeton({ lireCle: lireCleGarmin }),
});

/** Vrai si GARMIN_API_KEY est définie (sans jamais exposer sa valeur). */
export function cleGarminConfiguree(): boolean {
  return Boolean(process.env.GARMIN_API_KEY?.trim());
}
