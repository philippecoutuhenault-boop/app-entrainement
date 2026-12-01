import { describe, expect, it } from "vitest";
import {
  dateExpirationDesMetadonnees,
  etatExpiration,
  messageExpiration,
} from "@/lib/garmin/expiration";

describe("etatExpiration", () => {
  it("date absente ou invalide → inconnue, sans message", () => {
    expect(etatExpiration(null, "2026-12-01")).toEqual({ statut: "inconnue" });
    expect(etatExpiration("2026-02-30", "2026-12-01")).toEqual({ statut: "inconnue" });
    expect(messageExpiration({ statut: "inconnue" })).toBeNull();
  });

  it("J−8 : pas d'avertissement", () => {
    const e = etatExpiration("2026-12-09", "2026-12-01");
    expect(e).toEqual({ statut: "ok", date: "2026-12-09", joursRestants: 8 });
    expect(messageExpiration(e)).toBeNull();
  });

  it("J−7 : l'avertissement apparaît", () => {
    const e = etatExpiration("2026-12-08", "2026-12-01");
    expect(e.statut).toBe("bientot");
    expect(messageExpiration(e)).toBe(
      "La clé Garmin expire dans 7 jours (2026-12-08). Renouvelle-la dans Garmin Connect.",
    );
  });

  it("J−1 et J0", () => {
    expect(messageExpiration(etatExpiration("2026-12-02", "2026-12-01"))).toContain("dans 1 jour (");
    const j0 = etatExpiration("2026-12-01", "2026-12-01");
    expect(j0).toEqual({ statut: "bientot", date: "2026-12-01", joursRestants: 0 });
    expect(messageExpiration(j0)).toContain("expire aujourd'hui");
  });

  it("le lendemain : expirée", () => {
    const e = etatExpiration("2026-11-30", "2026-12-01");
    expect(e).toEqual({ statut: "expiree", date: "2026-11-30", joursRestants: -1 });
    expect(messageExpiration(e)).toContain("a expiré le 2026-11-30");
  });
});

describe("dateExpirationDesMetadonnees", () => {
  it("lit garmin_cle_expiration seulement si c'est une date valide", () => {
    expect(dateExpirationDesMetadonnees({ garmin_cle_expiration: "2027-03-01" })).toBe("2027-03-01");
    expect(dateExpirationDesMetadonnees({ garmin_cle_expiration: 20270301 })).toBeNull();
    expect(dateExpirationDesMetadonnees({})).toBeNull();
    expect(dateExpirationDesMetadonnees(undefined)).toBeNull();
  });
});
