import { describe, expect, it } from "vitest";
import {
  avertissementsLisibilite,
  couleursDesMetadonnees,
  couleursDuFormulaire,
  couleursEffectives,
  feuilleCouleursSports,
} from "@/lib/theme/couleurs-sports";
import { COULEURS_SPORTS } from "@/lib/theme/palette";

describe("couleurs des sports (métadonnées du compte)", () => {
  it("garde seulement les #rrggbb valides", () => {
    const choix = couleursDesMetadonnees({
      couleurs_sports: {
        course: { clair: "#112233", sombre: "rouge" },
        velo: { clair: "</style><script>", sombre: "#AABBCC" },
        inconnu: { clair: "#000000" },
      },
    });
    expect(choix).toEqual({ course: { clair: "#112233" }, velo: { sombre: "#aabbcc" } });
  });

  it("sans métadonnées : aucun choix, couleurs par défaut, aucune feuille", () => {
    expect(couleursDesMetadonnees(undefined)).toEqual({});
    expect(couleursEffectives({}).course).toEqual(COULEURS_SPORTS.course);
    expect(feuilleCouleursSports({})).toBe("");
  });

  it("feuille de style : mode clair et mode sombre séparés", () => {
    expect(feuilleCouleursSports({ course: { clair: "#112233", sombre: "#445566" } })).toBe(
      ":root{--sport-course:#112233;}@media (prefers-color-scheme: dark){:root{--sport-course:#445566;}}",
    );
  });

  it("formulaire : une valeur par défaut n'est pas enregistrée, une valeur invalide refuse tout", () => {
    const champs: Record<string, string> = {
      "course-clair": COULEURS_SPORTS.course.clair,
      "trail-sombre": "#ABCDEF",
    };
    expect(couleursDuFormulaire((n) => champs[n] ?? null)).toEqual({ trail: { sombre: "#abcdef" } });
    expect(couleursDuFormulaire((n) => (n === "velo-clair" ? "jaune" : null))).toBeNull();
  });

  it("signale une couleur peu lisible (jaune pâle sur blanc)", () => {
    const av = avertissementsLisibilite(couleursEffectives({ velo: { clair: "#ffee88" } }));
    expect(av).toHaveLength(1);
    expect(av[0]).toMatchObject({ groupe: "velo", mode: "clair" });
    expect(av[0]!.contraste).toBeLessThan(3);
  });
});
