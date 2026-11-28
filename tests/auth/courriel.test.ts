import { describe, expect, it } from "vitest";
import { estCourrielAutorise, normaliserCourriel } from "@/lib/auth/courriel";

describe("normaliserCourriel", () => {
  it("retire les espaces et met en minuscules", () => {
    expect(normaliserCourriel("  Athlete@Example.TEST ")).toBe("athlete@example.test");
  });
});

describe("estCourrielAutorise", () => {
  const autorise = "athlete@example.test";

  it("accepte le courriel autorisé, sans tenir compte de la casse ni des espaces", () => {
    expect(estCourrielAutorise("athlete@example.test", autorise)).toBe(true);
    expect(estCourrielAutorise(" ATHLETE@example.test ", autorise)).toBe(true);
    expect(estCourrielAutorise("athlete@example.test", " Athlete@Example.test ")).toBe(true);
  });

  it("refuse tout autre courriel", () => {
    expect(estCourrielAutorise("autre@example.test", autorise)).toBe(false);
    expect(estCourrielAutorise("athlete@example.test.evil", autorise)).toBe(false);
    expect(estCourrielAutorise("xathlete@example.test", autorise)).toBe(false);
  });

  it("refuse tout si le courriel ou ALLOWED_EMAIL est absent ou vide", () => {
    expect(estCourrielAutorise(undefined, autorise)).toBe(false);
    expect(estCourrielAutorise(null, autorise)).toBe(false);
    expect(estCourrielAutorise("", autorise)).toBe(false);
    expect(estCourrielAutorise("athlete@example.test", undefined)).toBe(false);
    expect(estCourrielAutorise("athlete@example.test", "")).toBe(false);
    expect(estCourrielAutorise("   ", "   ")).toBe(false);
  });
});
