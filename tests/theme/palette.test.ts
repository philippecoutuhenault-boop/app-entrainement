import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  CONTRASTE_GRAPHIQUE,
  COULEUR_COMPETITION,
  COULEURS_SPORTS,
  COULEURS_ZONES,
  GROUPES_COULEUR_SPORT,
  PASTILLES_TYPE,
  TYPES_SEANCE,
  contraste,
  contrasteMinimal,
  groupeCouleur,
  varSport,
  type Teinte,
} from "@/lib/theme/palette";

const css = readFileSync(join(process.cwd(), "app/globals.css"), "utf8");
// Le bloc sombre est le dernier « @media (prefers-color-scheme: dark) » du fichier.
const coupure = css.lastIndexOf("@media (prefers-color-scheme: dark)");
const [clair, sombre] = [css.slice(0, coupure), css.slice(coupure)];

const variable = (bloc: string, nom: string) =>
  new RegExp(`--${nom}:\\s*(#[0-9a-f]{6});`, "i").exec(bloc)?.[1]?.toLowerCase();

const toutes: [string, Teinte][] = [
  ...Object.entries(COULEURS_ZONES).map(([n, t]) => [`zone-${n}`, t] as [string, Teinte]),
  ...GROUPES_COULEUR_SPORT.map((g) => [`sport-${g}`, COULEURS_SPORTS[g]] as [string, Teinte]),
  ["type-competition", COULEUR_COMPETITION],
];

describe("contraste", () => {
  it("noir sur blanc = 21, blanc sur blanc = 1", () => {
    expect(contraste("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contraste("#ffffff", "#ffffff")).toBeCloseTo(1, 5);
  });
});

describe("palette", () => {
  it.each(toutes)("%s : au moins 3:1 en mode clair et sombre", (_nom, t) => {
    expect(contrasteMinimal(t.clair, "clair")).toBeGreaterThanOrEqual(CONTRASTE_GRAPHIQUE);
    expect(contrasteMinimal(t.sombre, "sombre")).toBeGreaterThanOrEqual(CONTRASTE_GRAPHIQUE);
  });

  it.each(toutes)("%s : globals.css a les mêmes valeurs que palette.ts", (nom, t) => {
    expect(variable(clair, nom)).toBe(t.clair);
    expect(variable(sombre, nom)).toBe(t.sombre);
  });

  it("chaque type a une pastille; Z1 gris → récupération, Z5 → intervalles et VO2max", () => {
    expect(Object.keys(PASTILLES_TYPE).sort()).toEqual([...TYPES_SEANCE].sort());
    expect(PASTILLES_TYPE.recuperation).toEqual({ forme: "zone", zone: 1 });
    expect(PASTILLES_TYPE.vo2max).toEqual({ forme: "zone", zone: 5 });
    expect(PASTILLES_TYPE.competition.forme).toBe("competition");
    expect(PASTILLES_TYPE.technique.forme).toBe("contour");
  });

  it("vélo route et home-trainer partagent la couleur vélo; randonnée = autre", () => {
    expect(groupeCouleur("velo_route")).toBe("velo");
    expect(varSport("home_trainer")).toBe("var(--sport-velo)");
    expect(groupeCouleur("randonnee")).toBe("autre");
  });
});
