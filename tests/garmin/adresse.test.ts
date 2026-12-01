import { describe, expect, it } from "vitest";
import { lireAdresse } from "@/lib/garmin/adresse";

describe("lireAdresse (saisie à la main)", () => {
  it("accepte un chemin avec sa requête", () => {
    expect(lireAdresse(" /sleep-service/sleep/dailySleep?date=2026-12-01 ")).toEqual({
      ok: true,
      chemin: "/sleep-service/sleep/dailySleep?date=2026-12-01",
    });
  });

  it("accepte une URL complète sur l'hôte Garmin", () => {
    expect(lireAdresse("https://personal.connectapi.garmin.com/hrv-service/hrv/2026-12-01")).toEqual({
      ok: true,
      chemin: "/hrv-service/hrv/2026-12-01",
    });
  });

  it("refuse tout autre hôte, http, et les identifiants dans l'URL", () => {
    for (const s of [
      "https://exemple.com/x",
      "//exemple.com/x",
      "http://personal.connectapi.garmin.com/x",
      "https://personal.connectapi.garmin.com.exemple.com/x",
      "https://moi:secret@personal.connectapi.garmin.com/x",
      "javascript:alert(1)",
    ]) {
      expect(lireAdresse(s).ok, s).toBe(false);
    }
  });

  it("garde « .. » sur l'hôte Garmin et refuse sa forme encodée", () => {
    expect(lireAdresse("/a/../b")).toEqual({ ok: true, chemin: "/b" });
    expect(lireAdresse("/a/%2e%2e/b").ok).toBe(false);
    expect(lireAdresse("/a%2Fb").ok).toBe(false);
  });

  it("vide, espaces ou texte quelconque → message", () => {
    expect(lireAdresse("")).toEqual({ ok: false, erreur: "Entre une adresse." });
    expect(lireAdresse("/a b").ok).toBe(false);
    expect(lireAdresse("hrv-service").ok).toBe(false);
  });
});
