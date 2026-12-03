import { describe, expect, it } from "vitest";
import { afficherTauxDesMetadonnees } from "@/lib/calendrier/preferences";
import { tauxRealisation, texteTaux, volumeVide, type Volume } from "@/lib/calendrier/totaux";

const vol = (v: Partial<Volume>): Volume => ({ ...volumeVide(), nb: 1, ...v });

describe("taux de réalisation (option, désactivée par défaut)", () => {
  it("désactivé sauf si l'option vaut true", () => {
    expect(afficherTauxDesMetadonnees(undefined)).toBe(false);
    expect(afficherTauxDesMetadonnees({})).toBe(false);
    expect(afficherTauxDesMetadonnees({ afficher_taux_realisation: "true" })).toBe(false);
    expect(afficherTauxDesMetadonnees({ afficher_taux_realisation: false })).toBe(false);
    expect(afficherTauxDesMetadonnees({ afficher_taux_realisation: true })).toBe(true);
  });

  it("réalisé ÷ prévu pour la durée et la charge", () => {
    const t = tauxRealisation(vol({ dureeS: 36000, charge: 500 }), vol({ dureeS: 33120, charge: 440 }));
    expect(t).toEqual({ duree: 92, charge: 88, chargeMinimum: false });
    expect(texteTaux(t)).toBe("durée 92 % · charge 88 %");
  });

  it("rien de prévu : pas de taux", () => {
    expect(texteTaux(tauxRealisation(undefined, vol({ dureeS: 3600, charge: 50 })))).toBe("durée — · charge —");
  });

  it("charge prévue incomplète : pas de taux de charge; réalisée incomplète : minimum", () => {
    expect(tauxRealisation(vol({ dureeS: 3600, charge: 50, chargesIncompletes: 1 }), vol({ dureeS: 3600, charge: 50 })).charge).toBeNull();
    const t = tauxRealisation(vol({ dureeS: 3600, charge: 50 }), vol({ dureeS: 3600, charge: 40, chargesIncompletes: 1 }));
    expect(texteTaux(t)).toBe("durée 100 % · charge ≥ 80 %");
  });

  it("rien de réalisé : 0 %", () => {
    expect(texteTaux(tauxRealisation(vol({ dureeS: 3600, charge: 50 }), undefined))).toBe("durée 0 % · charge 0 %");
  });
});
