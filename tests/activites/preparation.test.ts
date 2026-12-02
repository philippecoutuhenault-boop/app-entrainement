import { describe, expect, it } from "vitest";
import { estNomFit } from "@/lib/activites/limites";
import { analyserFit, construireImport } from "@/lib/activites/preparation";
import { decoderColonne } from "@/lib/fit/flux";
import { zonesFc } from "@/lib/metrics/zones";
import { lireFixture } from "../fit/reference";

describe("construireImport", () => {
  const analyse = analyserFit(lireFixture("course-2026-11-19.fit"));
  const { activite, flux } = construireImport(analyse, {
    idExterne: "abc",
    cheminFichier: "u/abc.fit",
    zonesFc: zonesFc(160, 180, 198),
  });

  it("reprend les valeurs de la session", () => {
    expect(activite).toMatchObject({
      source: "fit",
      id_externe: "abc",
      debut: "2026-11-19T19:37:33.000Z",
      sport: "course",
      sous_sport: null,
      duree_s: 2532,
      duree_ecoulee_s: 2624,
      distance_m: 9355.07,
      denivele_pos_m: 32,
      fc_moy: 137,
      fc_max: 158,
      puissance_moy: 403,
      puissance_norm: 413,
      fichier_fit: "u/abc.fit",
    });
  });

  it("temps en zones : FC max 158 → rien en Z3 et plus, total = durée avec signal", () => {
    const z = activite.temps_par_zone.fc!;
    expect(z["3"] + z["4"] + z["5"]).toBe(0);
    expect(Math.abs(z["1"] + z["2"] - activite.temps_par_zone.avec_signal)).toBeLessThanOrEqual(1);
  });

  it("flux encodé relu à l'identique", () => {
    expect(flux.nb_echantillons).toBe(2536);
    expect(decoderColonne(Buffer.from(flux.fc!, "base64"))).toEqual(analyse.flux.fc);
  });

  it("sans zones FC : temps_par_zone.fc null", () => {
    const { activite: a } = construireImport(analyse, { idExterne: "x", cheminFichier: "x", zonesFc: [] });
    expect(a.temps_par_zone.fc).toBeNull();
    expect(a.temps_par_zone.avec_signal).toBeGreaterThan(2500);
  });
});

describe("construireImport : valeurs hors des limites de la base", () => {
  const base = analyserFit(lireFixture("course-2026-11-19.fit"));
  const avec = (resume: Partial<typeof base.resume>) =>
    construireImport({ ...base, resume: { ...base.resume, ...resume } }, { idExterne: "x", cheminFichier: "x", zonesFc: [] })
      .activite;

  it("FC 0 (Zwift sans ceinture cardio) : FC moyenne et max à null", () => {
    expect(avec({ fcMoy: 0, fcMax: 0 })).toMatchObject({ fc_moy: null, fc_max: null });
  });

  it("FC aberrante (> 250) : null", () => {
    expect(avec({ fcMoy: 140, fcMax: 255 })).toMatchObject({ fc_moy: 140, fc_max: null });
  });

  it("puissance, distance et D+ négatifs ou trop grands : null", () => {
    expect(avec({ puissanceMoy: -1, puissanceNorm: 40_000, distanceM: -5, deniveleM: 2_000_000 })).toMatchObject({
      puissance_moy: null,
      puissance_norm: null,
      distance_m: null,
      denivele_pos_m: null,
    });
  });

  it("valeurs valides gardées (FC arrondie)", () => {
    expect(avec({ fcMoy: 137.6, puissanceMoy: 0, distanceM: 0 })).toMatchObject({
      fc_moy: 138,
      puissance_moy: 0,
      distance_m: 0,
    });
  });
});

describe("estNomFit", () => {
  it.each([
    ["course.fit", true],
    ["COURSE.FIT", true],
    ["course.fit.zip", false],
    ["course.gpx", false],
  ])("%s → %s", (nom, attendu) => {
    expect(estNomFit(nom)).toBe(attendu);
  });
});
