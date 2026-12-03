import { describe, expect, it } from "vitest";
import {
  calculerActivite,
  lignesDailyMetrics,
  sportsTouchesParSeuil,
  traiterChargesEnAttente,
  type ActiviteACalculer,
  type ChargeCalculee,
  type DepotCharge,
  type SeuilDate,
} from "@/lib/charge/recalcul";
import type { FluxCharge } from "@/lib/metrics/charge/methode";
import type { LigneMetrique } from "@/lib/metrics/charge/quotidien";

const seuil = (s: Partial<SeuilDate>): SeuilDate => ({
  sport: "course",
  dateEffet: "2026-04-01",
  fcMax: 198,
  lt1Fc: 160,
  lt2Fc: 180,
  lt1Kmh: 14,
  lt2Kmh: 17,
  ftpW: null,
  cssS100m: null,
  ...s,
});
const SEUILS: SeuilDate[] = [
  seuil({}),
  seuil({ dateEffet: "2026-11-15", lt2Kmh: 16 }),
  seuil({ sport: "trail" }),
  seuil({ sport: "velo", lt1Fc: 152, lt2Fc: 172, lt1Kmh: null, lt2Kmh: null, ftpW: 287 }),
];
const FC_REPOS = [{ date: "2026-11-01", fcRepos: 49 }];

const activite = (a: Partial<ActiviteACalculer>): ActiviteACalculer => ({
  id: "a",
  debut: new Date("2026-11-10T12:00:00Z"),
  sport: "course",
  sousSport: null,
  dureeS: 3600,
  distanceM: 17000,
  fcMoy: null,
  puissanceNorm: null,
  tempsParZone: null,
  ...a,
});

describe("Charge d'une activité avec les seuils en vigueur à sa date", () => {
  it("avant et après un nouveau LT2", () => {
    expect(calculerActivite(activite({}), null, SEUILS, FC_REPOS).charge).toBe(100);
    const apres = calculerActivite(activite({ debut: new Date("2026-11-20T12:00:00Z"), distanceM: 16000 }), null, SEUILS, FC_REPOS);
    expect(apres.charge).toBe(100);
  });

  it("jour de Toronto : 23 h le 14 novembre à Toronto reste avant le seuil du 15", () => {
    const r = calculerActivite(activite({ debut: new Date("2026-11-15T04:00:00Z") }), null, SEUILS, FC_REPOS);
    expect(r.charge).toBe(100); // LT2 17 km/h
  });

  it("découplage pour une sortie longue en Z1–Z2", () => {
    const temps = Array.from({ length: 4200 }, (_, i) => i);
    const flux: FluxCharge = {
      temps,
      fc: temps.map((t) => (t < 2400 ? 140 : 147)),
      vitesse: temps.map(() => 12 / 3.6),
      puissance: null,
    };
    const zones = { fc: { "1": 0, "2": 4200, "3": 0, "4": 0, "5": 0 }, avec_signal: 4200, sans_signal: 0 };
    const r = calculerActivite(activite({ dureeS: 4200, tempsParZone: zones }), flux, SEUILS, FC_REPOS);
    expect(r.methode).toBe("allure");
    expect(r.decouplagePct).toBeCloseTo(4.76, 1);
  });

  it("musculation sans FC : inconnue", () => {
    const r = calculerActivite(activite({ sport: "musculation", distanceM: null }), null, SEUILS, FC_REPOS);
    expect(r).toMatchObject({ charge: null, methode: "inconnue", decouplagePct: null });
  });
});

describe("Recalcul avec un dépôt en mémoire", () => {
  function depotMemoire(activites: ActiviteACalculer[]) {
    const calculees = new Map<string, ChargeCalculee>();
    let lignes: LigneMetrique[] = [];
    const depot: DepotCharge = {
      async activitesACalculer(limite) {
        return activites.filter((a) => !calculees.has(a.id)).slice(0, limite);
      },
      async compterACalculer() {
        return activites.filter((a) => !calculees.has(a.id)).length;
      },
      async flux() {
        return null;
      },
      async seuils() {
        return SEUILS;
      },
      async fcRepos() {
        return FC_REPOS;
      },
      async enregistrerCharge(id, c) {
        calculees.set(id, c);
      },
      async chargesActivites() {
        return activites.map((a) => ({
          debut: a.debut,
          sport: a.sport,
          charge: calculees.get(a.id)?.charge ?? null,
          methode: calculees.get(a.id)?.methode ?? null,
        }));
      },
      async remplacerDailyMetrics(l) {
        lignes = l;
      },
    };
    return { depot, calculees, lignes: () => lignes };
  }

  it("calcule tout puis reconstruit daily_metrics", async () => {
    const activites = [
      activite({ id: "1", debut: new Date("2026-11-02T12:00:00Z") }),
      activite({ id: "2", debut: new Date("2026-11-03T12:00:00Z"), sport: "musculation", distanceM: null }),
    ];
    const m = depotMemoire(activites);
    const bilan = await traiterChargesEnAttente(m.depot, { budgetMs: 10_000, tailleLot: 1 });
    expect(bilan.traitees).toBe(2);
    expect(bilan.restantes).toBe(0);
    const total = m.lignes().filter((l) => l.sport === "total");
    expect(total[0]).toMatchObject({ date: "2026-11-02", charge: 100, ctl: 2.38 });
    expect(total[1]).toMatchObject({ date: "2026-11-03", charge: 0, nb_inconnues: 1 });
  });

  it("budget épuisé : s'arrête et dit combien il en reste", async () => {
    const m = depotMemoire([activite({ id: "1" }), activite({ id: "2" })]);
    let t = 0;
    const bilan = await traiterChargesEnAttente(m.depot, { budgetMs: 1, tailleLot: 5, horloge: () => t++ });
    expect(bilan.traitees).toBe(0);
    expect(bilan.restantes).toBe(2);
    expect(bilan.lignesQuotidiennes).toBeNull();
  });

  it("rien à calculer : reconstruit seulement si demandé", async () => {
    const m = depotMemoire([]);
    expect((await traiterChargesEnAttente(m.depot, { budgetMs: 1000 })).lignesQuotidiennes).toBeNull();
    expect((await traiterChargesEnAttente(m.depot, { budgetMs: 1000, reconstruire: true })).lignesQuotidiennes).toBe(0);
  });

  it("synchro sans nouvelle activité : daily_metrics prolongée jusqu'à aujourd'hui (repos = 0)", async () => {
    const m = depotMemoire([activite({ id: "1", debut: new Date("2026-11-30T12:00:00Z") })]);
    await traiterChargesEnAttente(m.depot, { budgetMs: 10_000 }); // calcule l'activité
    const bilan = await traiterChargesEnAttente(m.depot, {
      budgetMs: 10_000,
      reconstruire: true,
      maintenant: new Date("2026-12-03T11:00:00Z"),
    });
    expect(bilan.traitees).toBe(0);
    const total = m.lignes().filter((l) => l.sport === "total");
    expect(total.map((l) => l.date)).toEqual(["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03"]);
    expect(total.slice(1).map((l) => l.charge)).toEqual([0, 0, 0]);
    expect(total[3]!.atl).toBeLessThan(total[1]!.atl);
  });

  it("daily_metrics va jusqu'à aujourd'hui", () => {
    const l = lignesDailyMetrics([{ debut: new Date("2026-11-30T12:00:00Z"), sport: "course", charge: 50, methode: "allure" }], new Date("2026-12-02T12:00:00Z"));
    expect(l.filter((x) => x.sport === "total").map((x) => x.date)).toEqual(["2026-11-30", "2026-12-01", "2026-12-02"]);
  });
});

describe("Sports touchés par un nouveau seuil", () => {
  it("vélo, natation, course (et sports qui prennent la FC de course)", () => {
    expect(sportsTouchesParSeuil("velo")).toEqual(["velo_route", "home_trainer"]);
    expect(sportsTouchesParSeuil("natation")).toEqual(["natation"]);
    expect(sportsTouchesParSeuil("course")).toContain("trail");
    expect(sportsTouchesParSeuil("course")).not.toContain("velo_route");
  });
});
