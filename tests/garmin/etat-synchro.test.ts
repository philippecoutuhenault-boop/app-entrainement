import { describe, expect, it } from "vitest";
import {
  CHAMP_SYNCHRO,
  formaterMoment,
  LIBELLES_STATUT,
  lireResultatSynchro,
  resumeSynchro,
  statutSynchro,
} from "@/lib/garmin/etat-synchro";
import type { ResultatSynchro } from "@/lib/garmin/synchro";

const base: ResultatSynchro = {
  debut: "2026-12-01T11:03:00.000Z",
  fin: "2026-12-01T11:03:20.000Z",
  declencheur: "cron",
  periode: { debut: "2026-11-29", fin: "2026-12-01" },
  activites: { ajoutees: 1, doublons: 0, dejaSynchronisees: 2 },
  journees: { ajoutees: 3, misesAJour: 0 },
  erreurs: [],
  cleRefusee: false,
};

describe("lireResultatSynchro", () => {
  it("relit le résultat gardé dans app_metadata", () => {
    expect(lireResultatSynchro({ provider: "email", [CHAMP_SYNCHRO]: base })).toEqual(base);
  });

  it("null sans synchro ou avec une valeur illisible", () => {
    expect(lireResultatSynchro(undefined)).toBeNull();
    expect(lireResultatSynchro({})).toBeNull();
    expect(lireResultatSynchro({ [CHAMP_SYNCHRO]: { debut: "hier" } })).toBeNull();
  });

  it("complète les champs manquants ou invalides", () => {
    const r = lireResultatSynchro({
      [CHAMP_SYNCHRO]: { debut: base.debut, activites: { ajoutees: -3 }, erreurs: ["a", 2], declencheur: "x" },
    });
    expect(r).toMatchObject({
      fin: base.debut,
      declencheur: "cron",
      activites: { ajoutees: 0, doublons: 0, dejaSynchronisees: 0 },
      erreurs: ["a"],
      cleRefusee: false,
    });
  });
});

describe("affichage de l'état", () => {
  it("synchro réussie", () => {
    expect(statutSynchro(base)).toBe("ok");
    expect(resumeSynchro(base)).toBe("1 activité ajoutée, 3 journées ajoutées");
  });

  it("doublons, mises à jour et erreurs", () => {
    const r = {
      ...base,
      activites: { ajoutees: 0, doublons: 2, dejaSynchronisees: 0 },
      journees: { ajoutees: 1, misesAJour: 2 },
      erreurs: ["x"],
    };
    expect(statutSynchro(r)).toBe("partielle");
    expect(resumeSynchro(r)).toBe(
      "0 activité ajoutée, 2 doublons ignorés, 1 journée ajoutée, 2 journées mises à jour, 1 erreur",
    );
  });

  it("erreur 401 affichée clairement", () => {
    const r = { ...base, cleRefusee: true, erreurs: ["Clé Garmin expirée ou invalide"] };
    expect(statutSynchro(r)).toBe("cle-refusee");
    expect(LIBELLES_STATUT[statutSynchro(r)]).toBe("Clé Garmin expirée ou invalide");
    expect(resumeSynchro(r)).toBe("Clé Garmin expirée ou invalide");
  });

  it("date et heure de Toronto", () => {
    expect(formaterMoment(base.debut)).toBe("2026-12-01, 06 h 03");
  });
});
