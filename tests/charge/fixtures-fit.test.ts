import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { analyserFit, calculerTempsParZone } from "@/lib/activites/preparation";
import { calculerActivite, type SeuilDate } from "@/lib/charge/recalcul";
import { puissanceNormalisee } from "@/lib/metrics/charge/puissance";
import { zonesFc } from "@/lib/metrics/zones";

const DOSSIER = path.join(__dirname, "..", "fixtures");
const lire = (f: string) => analyserFit(new Uint8Array(readFileSync(path.join(DOSSIER, f))));

const SEUILS: SeuilDate[] = [
  { sport: "course", dateEffet: "2026-04-01", fcMax: 198, lt1Fc: 160, lt2Fc: 180, lt1Kmh: 14, lt2Kmh: 17, ftpW: null, cssS100m: null },
  { sport: "velo", dateEffet: "2026-04-01", fcMax: 198, lt1Fc: 152, lt2Fc: 172, lt1Kmh: null, lt2Kmh: null, ftpW: 287, cssS100m: null },
];
const FC_REPOS = [{ date: "2026-11-01", fcRepos: 49 }];

describe("Charge des fixtures .FIT réelles", () => {
  it("vélo (home-trainer) : NP du flux ≥ puissance moyenne, et proche d'elle sur un effort régulier", () => {
    const a = lire("velo-2026-11-28.fit");
    const np = puissanceNormalisee(a.flux.temps, a.flux.puissance)!;
    const moyenne = a.resume.puissanceMoy!;
    expect(np).toBeGreaterThanOrEqual(moyenne * 0.99);
    expect(np).toBeLessThan(moyenne * 1.3);
  });

  for (const fichier of ["course-2026-11-19.fit", "course-2026-11-26.fit", "course-2026-11-29.fit", "velo-2026-11-28.fit"]) {
    it(`${fichier} : charge plausible, méthode attendue`, () => {
      const a = lire(fichier);
      const r = a.resume;
      const c = calculerActivite(
        {
          id: fichier,
          debut: r.debut,
          sport: r.sport,
          sousSport: r.sousSport,
          dureeS: r.dureeS,
          distanceM: r.distanceM,
          fcMoy: r.fcMoy,
          puissanceNorm: r.puissanceNorm,
          tempsParZone: calculerTempsParZone(a, zonesFc(160, 180, 198)),
        },
        a.flux,
        SEUILS,
        FC_REPOS,
      );
      expect(c.source).toBe("flux");
      expect(c.charge).not.toBeNull();
      // Entre 10 et 150 points par heure : ordre de grandeur d'un entraînement réel.
      const parHeure = c.charge! / (r.dureeS / 3600);
      expect(parHeure).toBeGreaterThan(10);
      expect(parHeure).toBeLessThan(150);
      if (r.sport === "course") expect(c.methode).toBe("allure");
    });
  }
});
