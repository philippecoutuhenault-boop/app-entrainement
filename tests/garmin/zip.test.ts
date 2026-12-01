import { readFileSync } from "node:fs";
import path from "node:path";
import { zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { ErreurZip, estFit, extraireFit } from "@/lib/garmin/zip";

const fit = new Uint8Array(readFileSync(path.join(__dirname, "..", "fixtures", "course-2026-11-29.fit")));

describe("extraireFit", () => {
  it("extrait le .FIT d'un zip comme Garmin le livre", () => {
    const zip = zipSync({ "25239421358_ACTIVITY.fit": fit });
    expect(estFit(zip)).toBe(false);
    expect(extraireFit(zip)).toEqual(fit);
  });

  it("ignore les autres fichiers du zip", () => {
    const zip = zipSync({ "lisezmoi.txt": new TextEncoder().encode("x"), "1_ACTIVITY.FIT": fit });
    expect(extraireFit(zip)).toEqual(fit);
  });

  it("accepte un .FIT non zippé", () => {
    expect(extraireFit(fit)).toBe(fit);
  });

  it("refuse un zip sans .FIT", () => {
    const zip = zipSync({ "a.txt": new TextEncoder().encode("x") });
    expect(() => extraireFit(zip)).toThrow(ErreurZip);
    expect(() => extraireFit(zip)).toThrow(/ne contient pas/);
  });

  it("refuse un fichier qui n'est ni zip ni .FIT", () => {
    expect(() => extraireFit(new TextEncoder().encode("<html>erreur</html>"))).toThrow(ErreurZip);
  });

  it("refuse un zip tronqué", () => {
    const zip = zipSync({ "1_ACTIVITY.fit": fit });
    expect(() => extraireFit(zip.slice(0, 200))).toThrow(ErreurZip);
  });
});
