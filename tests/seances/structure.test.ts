import { describe, expect, it } from "vitest";
import { estBloc, lireCible, lireStructure, structureVide } from "@/lib/seances/structure";

const valide = {
  version: 1,
  elements: [
    { genre: "echauffement", mesure: { type: "duree", secondes: 900 }, cible: { type: "fc", mode: "zone", zone: 2 } },
    {
      genre: "repetition",
      repetitions: 5,
      etapes: [
        { genre: "effort", mesure: { type: "duree", secondes: 240 }, cible: { type: "allure", mode: "plage", min: 16.5, max: 17 } },
        { genre: "recuperation", mesure: { type: "distance", metres: 400 }, cible: null, note: "  trot  " },
      ],
    },
  ],
  cible: null,
};

describe("lireStructure", () => {
  it("accepte une structure valide et nettoie les notes", () => {
    const s = lireStructure(valide);
    expect(s).not.toBeNull();
    expect(s!.elements).toHaveLength(2);
    const bloc = s!.elements[1]!;
    expect(estBloc(bloc)).toBe(true);
    if (estBloc(bloc)) expect(bloc.etapes[1]!.note).toBe("trot");
  });

  it("séance simple : aucun élément, cible facultative", () => {
    expect(lireStructure(structureVide())).toEqual(structureVide());
    expect(lireStructure({ version: 1, elements: [], cible: { type: "fc", mode: "zone", zone: 2 } })?.cible).toEqual({
      type: "fc",
      mode: "zone",
      zone: 2,
    });
  });

  it.each([
    ["mauvaise version", { ...valide, version: 2 }],
    ["répétitions à 0", { version: 1, elements: [{ genre: "repetition", repetitions: 0, etapes: valide.elements[1]!.etapes }] }],
    ["bloc vide", { version: 1, elements: [{ genre: "repetition", repetitions: 3, etapes: [] }] }],
    ["bloc imbriqué", { version: 1, elements: [{ genre: "repetition", repetitions: 2, etapes: [valide.elements[1]] }] }],
    ["durée négative", { version: 1, elements: [{ genre: "effort", mesure: { type: "duree", secondes: -5 }, cible: null }] }],
    ["zone 6", { version: 1, elements: [{ genre: "effort", mesure: { type: "duree", secondes: 60 }, cible: { type: "fc", mode: "zone", zone: 6 } }] }],
    ["genre inconnu", { version: 1, elements: [{ genre: "sprint", mesure: { type: "duree", secondes: 60 }, cible: null }] }],
    ["pas un objet", []],
  ])("refuse : %s", (_nom, v) => {
    expect(lireStructure(v)).toBeNull();
  });
});

describe("lireCible", () => {
  it("plage inversée refusée, absente = null", () => {
    expect(lireCible({ type: "puissance", mode: "plage", min: 300, max: 250 })).toBeUndefined();
    expect(lireCible(undefined)).toBeNull();
  });
});
