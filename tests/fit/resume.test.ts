import { describe, expect, it } from "vitest";
import { decoderFit, ErreurFit } from "@/lib/fit/decodage";
import { resumeDepuisFit } from "@/lib/fit/resume";
import { comparer, lireFixture, lireReferences, resumeFixture } from "./reference";

const references = lireReferences();

describe("garmin-reference.md", () => {
  it("contient les 4 fichiers de test", () => {
    expect(references.map((r) => r.fichier).sort()).toEqual([
      "course-2026-11-19.fit",
      "course-2026-11-26.fit",
      "course-2026-11-29.fit",
      "velo-2026-11-28.fit",
    ]);
  });
});

describe.each(references)("$fichier comparé à Garmin Connect", (ref) => {
  const resume = resumeFixture(ref.fichier);
  const lignes = comparer(ref, resume);

  it.each(lignes.filter((l) => !l.mesure.startsWith("FC")))("$mesure à 1 % près", (l) => {
    expect(Math.abs(l.ecartPct)).toBeLessThanOrEqual(1);
  });

  it("FC moyenne identique", () => {
    expect(resume.fcMoy).toBe(ref.fcMoy);
  });

  it("sport reconnu", () => {
    const attendu = ref.sport.startsWith("Vélo (home-trainer)") ? "home_trainer" : "course";
    expect(resume.sport).toBe(attendu);
  });

  it("début dans le jour du nom de fichier", () => {
    const jour = /(\d{4}-\d{2}-\d{2})/.exec(ref.fichier)![1];
    expect(resume.debut.toISOString().slice(0, 10)).toBe(jour);
  });
});

describe("puissance", () => {
  it("course : moyenne et normalisée lues dans la session", () => {
    const r = resumeFixture("course-2026-11-19.fit");
    expect(r.puissanceMoy).toBe(403);
    expect(r.puissanceNorm).toBe(413);
  });

  it("vélo Zwift : moyenne présente, normalisée absente du fichier", () => {
    const r = resumeFixture("velo-2026-11-28.fit");
    expect(r.puissanceMoy).toBe(188);
    expect(r.puissanceNorm).toBeNull();
  });
});

describe("fichiers invalides", () => {
  it("fichier vide", () => {
    expect(() => decoderFit(new Uint8Array())).toThrow(ErreurFit);
  });

  it("pas un .FIT", () => {
    expect(() => decoderFit(new TextEncoder().encode("bonjour, ceci n'est pas un FIT"))).toThrow(
      "Ce n'est pas un fichier .FIT.",
    );
  });

  it("fichier tronqué ou modifié", () => {
    const octets = new Uint8Array(lireFixture("course-2026-11-19.fit"));
    octets[5000] = (octets[5000]! + 1) % 256;
    expect(() => decoderFit(octets)).toThrow(ErreurFit);
  });

  it("aucune session", () => {
    expect(() => resumeDepuisFit({ sessions: [], records: [], evenements: [] })).toThrow(
      "Aucune activité",
    );
  });

  it("multisport", () => {
    const s = { startTime: new Date(), totalTimerTime: 10 };
    expect(() => resumeDepuisFit({ sessions: [s, s], records: [], evenements: [] })).toThrow(
      "multisport",
    );
  });
});
