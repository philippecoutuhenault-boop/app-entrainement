/** Message affiché quand Garmin refuse la clé (SPEC : erreur 401). */
export const MESSAGE_CLE_REFUSEE = "Clé Garmin expirée ou invalide";

/** Erreur d'appel à Garmin, avec un message lisible et le code HTTP s'il existe. */
export class ErreurGarmin extends Error {
  constructor(
    message: string,
    readonly statut: number | null = null,
  ) {
    super(message);
    this.name = "ErreurGarmin";
  }
}

/** 401 et 403 : la clé ou le jeton est refusé. */
export function estRefus(statut: number): boolean {
  return statut === 401 || statut === 403;
}
