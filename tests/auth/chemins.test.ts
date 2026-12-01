import { describe, expect, it } from "vitest";
import { cheminRetourSur, estCheminPublic } from "@/lib/auth/chemins";

describe("estCheminPublic", () => {
  it("laisse passer /login et /auth/confirm", () => {
    expect(estCheminPublic("/login")).toBe(true);
    expect(estCheminPublic("/auth/confirm")).toBe(true);
  });

  it("laisse passer les tâches Vercel Cron (protégées par CRON_SECRET)", () => {
    expect(estCheminPublic("/api/cron/garmin")).toBe(true);
    expect(estCheminPublic("/api/cronx")).toBe(false);
    expect(estCheminPublic("/api/autre")).toBe(false);
  });

  it("protège toutes les autres pages", () => {
    expect(estCheminPublic("/")).toBe(false);
    expect(estCheminPublic("/parametres")).toBe(false);
    expect(estCheminPublic("/login-bis")).toBe(false);
    expect(estCheminPublic("/auth")).toBe(false);
    expect(estCheminPublic("/auth/autre")).toBe(false);
  });
});

describe("cheminRetourSur", () => {
  it("garde un chemin interne", () => {
    expect(cheminRetourSur("/")).toBe("/");
    expect(cheminRetourSur("/parametres?onglet=zones")).toBe("/parametres?onglet=zones");
  });

  it("refuse les redirections vers un autre site", () => {
    expect(cheminRetourSur("https://evil.example")).toBe("/");
    expect(cheminRetourSur("//evil.example")).toBe("/");
    expect(cheminRetourSur("/\\evil.example")).toBe("/");
    expect(cheminRetourSur("/\tevil")).toBe("/");
    expect(cheminRetourSur("parametres")).toBe("/");
  });

  it("ne renvoie pas vers les pages publiques ni sur une valeur vide", () => {
    expect(cheminRetourSur("/login")).toBe("/");
    expect(cheminRetourSur("/auth/confirm?code=x")).toBe("/");
    expect(cheminRetourSur(null)).toBe("/");
    expect(cheminRetourSur(undefined)).toBe("/");
    expect(cheminRetourSur("")).toBe("/");
  });
});
