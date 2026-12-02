import { describe, expect, it } from "vitest";
import { ErreurBase, expliquerErreur } from "@/lib/activites/erreur-base";

describe("expliquerErreur", () => {
  it.each([
    [
      new ErreurBase("23514", 'new row for relation "activities" violates check constraint "activities_fc_moy_check"'),
      "valeur hors des limites acceptées par la base (contrainte activities_fc_moy_check)",
    ],
    [
      new ErreurBase("22P02", 'invalid input syntax for type smallint: "215.4"'),
      'valeur invalide pour la base (invalid input syntax for type smallint: "215.4")',
    ],
    [new ErreurBase("22003", "numeric field overflow"), "nombre trop grand pour la base (numeric field overflow)"],
    [new ErreurBase("42501", "permission denied"), "accès refusé par la base (droits ou sécurité des lignes)"],
    [
      new ErreurBase("PGRST202", "Could not find the function public.importer_activite_pour"),
      "base pas à jour : migration SQL à appliquer (Could not find the function public.importer_activite_pour)",
    ],
    [new ErreurBase("XX000", "erreur interne"), "erreur interne (code XX000)"],
    [new ErreurBase(undefined, "Bucket not found"), "Bucket not found"],
    [new Error("réseau coupé"), "réseau coupé"],
    ["n'importe quoi", "erreur inconnue"],
  ])("%#", (e, attendu) => {
    expect(expliquerErreur(e)).toBe(attendu);
  });

  it("coupe une cause trop longue", () => {
    const cause = expliquerErreur(new Error("x".repeat(500)));
    expect(cause.length).toBeLessThanOrEqual(140);
    expect(cause.endsWith("…")).toBe(true);
  });
});
