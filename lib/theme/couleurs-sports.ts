/**
 * Couleurs des sports choisies dans Paramètres, rangées dans les métadonnées du
 * compte Supabase Auth (champ couleurs_sports), sans table. Pur.
 *
 * Forme enregistrée : { course: { clair: "#7c4dce", sombre: "#a585f0" }, … }.
 * Seules les valeurs #rrggbb valides sont gardées; le reste prend la couleur
 * par défaut du thème (lib/theme/palette.ts).
 */
import {
  CONTRASTE_GRAPHIQUE,
  COULEURS_SPORTS,
  GROUPES_COULEUR_SPORT,
  contrasteMinimal,
  estHex,
  type GroupeCouleurSport,
  type Teinte,
} from "@/lib/theme/palette";

export const CHAMP_COULEURS_SPORTS = "couleurs_sports";

export type CouleursSports = Partial<Record<GroupeCouleurSport, Partial<Teinte>>>;

/** Couleurs enregistrées et valides (les autres sont ignorées). */
export function couleursDesMetadonnees(metadonnees: unknown): CouleursSports {
  const brut = (metadonnees as Record<string, unknown> | null | undefined)?.[CHAMP_COULEURS_SPORTS];
  if (!brut || typeof brut !== "object") return {};
  const resultat: CouleursSports = {};
  for (const g of GROUPES_COULEUR_SPORT) {
    const t = (brut as Record<string, unknown>)[g];
    if (!t || typeof t !== "object") continue;
    const { clair, sombre } = t as Record<string, unknown>;
    const teinte: Partial<Teinte> = {};
    if (estHex(clair)) teinte.clair = clair.toLowerCase();
    if (estHex(sombre)) teinte.sombre = sombre.toLowerCase();
    if (teinte.clair || teinte.sombre) resultat[g] = teinte;
  }
  return resultat;
}

/** Couleurs effectives : choix enregistré, sinon défaut. */
export function couleursEffectives(choix: CouleursSports): Record<GroupeCouleurSport, Teinte> {
  return Object.fromEntries(
    GROUPES_COULEUR_SPORT.map((g) => [
      g,
      { clair: choix[g]?.clair ?? COULEURS_SPORTS[g].clair, sombre: choix[g]?.sombre ?? COULEURS_SPORTS[g].sombre },
    ]),
  ) as Record<GroupeCouleurSport, Teinte>;
}

/**
 * Feuille de style qui remplace les variables --sport-* modifiées. Chaîne vide
 * sans choix enregistré. Les valeurs sont des #rrggbb validés : aucune injection.
 */
export function feuilleCouleursSports(choix: CouleursSports): string {
  const ligne = (mode: keyof Teinte) =>
    GROUPES_COULEUR_SPORT.flatMap((g) => {
      const v = choix[g]?.[mode];
      return v && estHex(v) ? [`--sport-${g}:${v};`] : [];
    }).join("");
  const clair = ligne("clair");
  const sombre = ligne("sombre");
  return [
    clair ? `:root{${clair}}` : "",
    sombre ? `@media (prefers-color-scheme: dark){:root{${sombre}}}` : "",
  ].join("");
}

/** Avertissements de lisibilité (contraste < 3:1 sur un fond du mode). */
export function avertissementsLisibilite(couleurs: Record<GroupeCouleurSport, Teinte>): {
  groupe: GroupeCouleurSport;
  mode: keyof Teinte;
  contraste: number;
}[] {
  return GROUPES_COULEUR_SPORT.flatMap((groupe) =>
    (["clair", "sombre"] as const).flatMap((mode) => {
      const c = contrasteMinimal(couleurs[groupe][mode], mode);
      return c < CONTRASTE_GRAPHIQUE ? [{ groupe, mode, contraste: Math.round(c * 10) / 10 }] : [];
    }),
  );
}

/**
 * Lit le formulaire de Paramètres (champs « <groupe>-clair », « <groupe>-sombre »).
 * Une couleur égale à la valeur par défaut n'est pas enregistrée. null si une
 * valeur est invalide.
 */
export function couleursDuFormulaire(lire: (nom: string) => string | null): CouleursSports | null {
  const resultat: CouleursSports = {};
  for (const g of GROUPES_COULEUR_SPORT) {
    for (const mode of ["clair", "sombre"] as const) {
      const v = lire(`${g}-${mode}`)?.trim().toLowerCase();
      if (!v) continue;
      if (!estHex(v)) return null;
      if (v !== COULEURS_SPORTS[g][mode]) resultat[g] = { ...resultat[g], [mode]: v };
    }
  }
  return resultat;
}
