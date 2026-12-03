import { describe, expect, it } from "vitest";
import {
  formaterCharge,
  formaterDecouplage,
  libelleMethode,
  texteChargePrevue,
  texteChargeRealisee,
} from "@/lib/charge/affichage";

const nbsp = (s: string) => s.replace(/[  ]/g, " ");

describe("Affichage de la charge", () => {
  it("inconnue : jamais 0", () => {
    expect(formaterCharge(null)).toBe("—");
    expect(texteChargeRealisee({ charge: null, methode: "inconnue" })).toBe("?");
    expect(texteChargeRealisee({ charge: null, methode: null })).toBe("…");
  });
  it("valeurs", () => {
    expect(formaterCharge(72.44)).toBe("72,4");
    expect(texteChargeRealisee({ charge: 56.1, methode: "puissance" })).toBe("56");
    expect(texteChargePrevue({ charge: 58.3, partielle: true })).toBe("≥ 58");
    expect(texteChargePrevue({ charge: 100, partielle: false })).toBe("100");
    expect(texteChargePrevue({ charge: null, partielle: false })).toBe("—");
    expect(nbsp(formaterDecouplage(4.76))).toBe("4,8 %");
  });
  it("méthode", () => {
    expect(libelleMethode("fc")).toBe("FC (hrTSS)");
    expect(libelleMethode("puissance", "resume")).toBe("Puissance (TSS), estimée à partir du résumé");
    expect(libelleMethode("inconnue")).toBe("Inconnue : ni FC ni RPE");
    expect(libelleMethode(null)).toBe("À calculer");
  });
});
