import { readFileSync } from "node:fs";
import { zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { creerClientGarmin } from "@/lib/garmin/client";
import {
  annulerImport,
  avancerImport,
  CHAMP_IMPORT,
  demarrerImport,
  ErreurImport,
  ilYaDouzeMois,
  libelleEtatImport,
  lireEtatImport,
  periodeCouverte,
  pourcentImport,
  secondesAvantReprise,
  type EtatImport,
} from "@/lib/garmin/import-historique";
import { creerGestionnaireJeton, type Fetch } from "@/lib/garmin/jeton";
import type { ValeursSante } from "@/lib/garmin/lecture";
import type { DepotSynchro } from "@/lib/garmin/synchro";
import { depotMemoire } from "../activites/depot-memoire";
import { CHEMIN_FIT_COURSE, fixtures, ID_COURSE_29 } from "./fixtures";
import { jwt } from "./simule";

/** 2026-12-01 16:00 à Toronto. Les fixtures couvrent 2026-11-29 → 2026-12-01. */
const DEPART = new Date("2026-12-01T21:00:00Z");
const fit = new Uint8Array(readFileSync(CHEMIN_FIT_COURSE));
const zipCourse = zipSync({ [`${ID_COURSE_29}_ACTIVITY.fit`]: fit });

const json = (corps: unknown) =>
  new Response(JSON.stringify(corps), { status: 200, headers: { "content-type": "application/json" } });
const vide = (status: number, entetes: Record<string, string> = {}) => new Response(null, { status, headers: entetes });

/** Horloge simulée : chaque appel à Garmin avance d'une seconde. */
function horloge() {
  let t = DEPART.getTime();
  return { maintenant: () => new Date(t), avancer: (ms: number) => (t += ms) };
}

const couvre = (debut: string, fin: string, jour: string) => debut <= jour && jour <= fin;

/** Plage demandée : paramètres startDate/endDate, ou chemin /hrv-service/hrv/daily/{debut}/{fin}. */
function plage(url: URL): [string, string] {
  const d = url.searchParams.get("startDate");
  const f = url.searchParams.get("endDate");
  if (d && f) return [d, f];
  const m = /\/(\d{4}-\d{2}-\d{2})\/(\d{4}-\d{2}-\d{2})$/.exec(url.pathname);
  return m ? [m[1]!, m[2]!] : ["", ""];
}

type Regle = (url: URL, debut: string, fin: string) => Response | undefined;

/**
 * Faux Garmin par plage de dates : la course du 2026-11-29 et la santé des
 * fixtures n'apparaissent que dans les tranches qui couvrent ces dates.
 * « regle » passe avant les réponses normales (erreurs simulées).
 */
function garmin(h: ReturnType<typeof horloge>, regle?: Regle) {
  const listes: string[] = [];
  const fichiers: string[] = [];
  const fetchFn = (async (entree: string | URL | Request) => {
    const url = new URL(String(entree));
    if (url.pathname.startsWith("/personalapitoken-service/")) {
      return new Response(jwt(Math.floor(DEPART.getTime() / 1000) + 86_400));
    }
    h.avancer(1000);
    const [debut, fin] = plage(url);
    const speciale = regle?.(url, debut, fin);
    if (speciale) return speciale;
    const p = url.pathname;
    if (p.startsWith("/activitylist-service/")) {
      listes.push(`${debut}/${fin}`);
      const liste = (fixtures.activites() as { activityId: number }[]).filter(
        (a) => String(a.activityId) === ID_COURSE_29,
      );
      return json(couvre(debut, fin, "2026-11-29") ? liste : []);
    }
    if (p === `/download-service/files/activity/${ID_COURSE_29}`) {
      fichiers.push(ID_COURSE_29);
      return new Response(Buffer.from(zipCourse), { status: 200, headers: { "content-type": "application/zip" } });
    }
    const avecSante = couvre(debut, fin, "2026-11-30") || couvre(debut, fin, "2026-11-29") || couvre(debut, fin, "2026-12-01");
    if (p.startsWith("/usersummary-service/")) return json(avecSante ? fixtures.resume() : { data: [] });
    if (p.startsWith("/sleep-service/")) return json(avecSante ? fixtures.sommeil() : []);
    // Comme en production : sans données, Garmin répond 204 pour la VFC.
    if (p.startsWith("/hrv-service/")) return avecSante ? json(fixtures.vfc()) : vide(204);
    return vide(404);
  }) as Fetch;
  const jeton = creerGestionnaireJeton({ lireCle: () => "cle", fetch: fetchFn, maintenant: () => h.maintenant().getTime() });
  return { client: creerClientGarmin({ jeton, fetch: fetchFn }), listes, fichiers };
}

function depotSynchro() {
  const m = depotMemoire();
  const sante = new Map<string, ValeursSante>();
  const depot: DepotSynchro = {
    ...m.depot,
    idsGarminConnus: async (ids) =>
      new Set(m.activites.filter((a) => a.source === "garmin" && ids.includes(a.id_externe)).map((a) => a.id_externe)),
    joursSanteExistants: async (dates) => new Set(dates.filter((d) => sante.has(d))),
    enregistrerSante: async (date, valeurs) => {
      sante.set(date, { ...sante.get(date), ...valeurs });
    },
  };
  return { ...m, depot, sante };
}

/** 4 semaines : 2026-11-04 → 2026-12-01, soit 4 tranches. */
const DEBUT = "2026-11-04";

describe("demarrerImport", () => {
  it("de la date choisie à aujourd'hui, en tranches de 7 jours", () => {
    const e = demarrerImport(DEBUT, DEPART);
    expect(e).toMatchObject({ dateDebut: DEBUT, dateFin: "2026-12-01", curseur: "2026-12-01", statut: "en_cours", tranchesTotal: 4 });
  });
  it("12 mois par défaut : 53 tranches", () => {
    expect(ilYaDouzeMois("2026-12-01")).toBe("2025-12-01");
    expect(demarrerImport(ilYaDouzeMois("2026-12-01"), DEPART).tranchesTotal).toBe(53);
  });
  it("refuse une date invalide, future ou de plus de 5 ans", () => {
    expect(() => demarrerImport("2026-02-30", DEPART)).toThrow(ErreurImport);
    expect(() => demarrerImport("2026-12-02", DEPART)).toThrow("passée");
    expect(() => demarrerImport("2021-11-30", DEPART)).toThrow("2021-12-01");
  });
});

describe("avancerImport", () => {
  it("importe tout : l'activité une seule fois, la santé des 3 jours, statut terminé", async () => {
    const h = horloge();
    const g = garmin(h);
    const d = depotSynchro();
    const e = await avancerImport(demarrerImport(DEBUT, DEPART), {
      client: g.client,
      depot: d.depot,
      budgetMs: 600_000,
      maintenant: h.maintenant,
    });
    expect(e.statut).toBe("termine");
    expect(e.curseur).toBeNull();
    expect(e.tranchesFaites).toBe(4);
    expect(g.listes).toEqual(["2026-11-25/2026-12-01", "2026-11-18/2026-11-24", "2026-11-11/2026-11-17", "2026-11-04/2026-11-10"]);
    expect(e.activites).toEqual({ ajoutees: 1, doublons: 0, dejaSynchronisees: 0 });
    expect(e.journees).toEqual({ ajoutees: 3, misesAJour: 0 });
    expect(e.erreurs).toEqual([]);
    expect(d.activites).toHaveLength(1);
    expect(d.sante.size).toBe(3);
    expect(pourcentImport(e)).toBe(100);
    expect(periodeCouverte(e)).toBe("2026-11-04 → 2026-12-01");
  });

  it("budget épuisé : s'arrête entre deux tranches et reprend au curseur, sans recommencer", async () => {
    const h = horloge();
    const g = garmin(h);
    const d = depotSynchro();
    const opts = { client: g.client, depot: d.depot, budgetMs: 5_000, maintenant: h.maintenant };

    const e1 = await avancerImport(demarrerImport(DEBUT, DEPART), opts);
    expect(e1.statut).toBe("en_cours");
    expect(e1.tranchesFaites).toBe(1); // 1re tranche : liste + .FIT + 3 santé = 5 s, le budget est épuisé
    expect(e1.curseur).toBe("2026-11-24");
    expect(periodeCouverte(e1)).toBe("2026-11-25 → 2026-12-01");

    // L'état passe par app_metadata (JSON) entre deux appels.
    let e = lireEtatImport(JSON.parse(JSON.stringify({ [CHAMP_IMPORT]: e1 })))!;
    while (e.statut === "en_cours") e = await avancerImport(e, opts);
    expect(e.statut).toBe("termine");
    expect(g.listes).toEqual(["2026-11-25/2026-12-01", "2026-11-18/2026-11-24", "2026-11-11/2026-11-17", "2026-11-04/2026-11-10"]);
    expect(g.fichiers).toHaveLength(1);
  });

  it("429 : pause jusqu'à Retry-After, puis reprise de la même tranche sans doublon", async () => {
    const h = horloge();
    let refus = 1;
    // La santé de la 1re tranche répond 429 une fois : l'activité est déjà importée.
    const g = garmin(h, (url) => {
      if (url.pathname.startsWith("/sleep-service/") && refus > 0) {
        refus -= 1;
        return vide(429, { "retry-after": "120" });
      }
      return undefined;
    });
    const d = depotSynchro();
    const opts = { client: g.client, depot: d.depot, budgetMs: 600_000, maintenant: h.maintenant };

    const e1 = await avancerImport(demarrerImport(DEBUT, DEPART), opts);
    expect(e1.statut).toBe("pause");
    expect(e1.curseur).toBe("2026-12-01");
    expect(e1.tranchesFaites).toBe(0);
    expect(e1.erreurs).toEqual([]);
    expect(secondesAvantReprise(e1, h.maintenant())).toBe(120);
    expect(libelleEtatImport(e1)).toMatch(/^Pause : Garmin limite les appels\. Reprise vers \d{2} h \d{2}\.$/);

    // Avant la fin de la pause : rien ne bouge.
    expect(await avancerImport(e1, opts)).toBe(e1);

    h.avancer(120_000);
    const e2 = await avancerImport(e1, opts);
    expect(e2.statut).toBe("termine");
    expect(e2.activites).toEqual({ ajoutees: 1, doublons: 0, dejaSynchronisees: 1 });
    expect(d.activites).toHaveLength(1);
    expect(g.fichiers).toHaveLength(1);
    expect(d.sante.size).toBe(3);
  });

  it("429 sans Retry-After : pause d'une minute; Retry-After énorme : une heure au plus", async () => {
    for (const [entete, attendu] of [[undefined, 60], ["86400", 3600]] as const) {
      const h = horloge();
      const g = garmin(h, () => vide(429, entete ? { "retry-after": entete } : {}));
      const e = await avancerImport(demarrerImport(DEBUT, DEPART), {
        client: g.client,
        depot: depotSynchro().depot,
        budgetMs: 600_000,
        maintenant: h.maintenant,
      });
      expect(e.statut).toBe("pause");
      expect(secondesAvantReprise(e, h.maintenant())).toBe(attendu);
    }
  });

  it("401 : clé refusée, l'import s'arrête et pourra reprendre", async () => {
    const h = horloge();
    let refuser = true;
    const g = garmin(h, () => (refuser ? vide(401) : undefined));
    const d = depotSynchro();
    const opts = { client: g.client, depot: d.depot, budgetMs: 600_000, maintenant: h.maintenant };
    const e1 = await avancerImport(demarrerImport(DEBUT, DEPART), opts);
    expect(e1.statut).toBe("cle_refusee");
    expect(e1.erreurs).toEqual(["Clé Garmin expirée ou invalide"]);

    refuser = false;
    const e2 = await avancerImport(e1, opts);
    expect(e2.statut).toBe("termine");
    expect(d.activites).toHaveLength(1);
  });

  it("période refusée (HTTP 400) : arrêt à la limite, la date est notée", async () => {
    const h = horloge();
    const g = garmin(h, (url, debut) =>
      url.pathname.startsWith("/activitylist-service/") && debut < "2026-11-15" ? vide(400) : undefined,
    );
    const e = await avancerImport(demarrerImport(DEBUT, DEPART), {
      client: g.client,
      depot: depotSynchro().depot,
      budgetMs: 600_000,
      maintenant: h.maintenant,
    });
    expect(e.statut).toBe("limite_atteinte");
    expect(e.limiteActivites).toBe("2026-11-17");
    expect(e.tranchesFaites).toBe(2);
    expect(libelleEtatImport(e)).toBe(
      "Garmin refuse les activités avant le 2026-11-18 : l'import s'est arrêté à cette date.",
    );
  });

  it("santé refusée sur une période ancienne : notée, les activités continuent", async () => {
    const h = horloge();
    const g = garmin(h, (url, debut) =>
      url.pathname.startsWith("/hrv-service/") && debut < "2026-11-15" ? vide(400) : undefined,
    );
    const e = await avancerImport(demarrerImport(DEBUT, DEPART), {
      client: g.client,
      depot: depotSynchro().depot,
      budgetMs: 600_000,
      maintenant: h.maintenant,
    });
    expect(e.statut).toBe("termine");
    expect(e.limiteSante).toBe("2026-11-17");
    expect(e.nbErreurs).toBe(2);
    expect(e.erreurs[0]).toBe("2026-11-11 → 2026-11-17 · VFC : réponse inattendue de Garmin (HTTP 400).");
  });

  it("relancer un import sur la même période ne crée aucun doublon", async () => {
    const h = horloge();
    const g = garmin(h);
    const d = depotSynchro();
    const opts = { client: g.client, depot: d.depot, budgetMs: 600_000, maintenant: h.maintenant };
    await avancerImport(demarrerImport(DEBUT, DEPART), opts);
    const e = await avancerImport(demarrerImport(DEBUT, DEPART), opts);
    expect(e.activites).toEqual({ ajoutees: 0, doublons: 0, dejaSynchronisees: 1 });
    expect(e.journees).toEqual({ ajoutees: 0, misesAJour: 3 });
    expect(d.activites).toHaveLength(1);
  });

  it("Garmin injoignable : pause de 5 minutes, message noté", async () => {
    const h = horloge();
    const g = garmin(h, () => {
      throw new TypeError("fetch failed");
    });
    const e = await avancerImport(demarrerImport(DEBUT, DEPART), {
      client: g.client,
      depot: depotSynchro().depot,
      budgetMs: 600_000,
      maintenant: h.maintenant,
    });
    expect(e.statut).toBe("pause");
    expect(e.erreurs).toEqual(["Garmin injoignable. Réessaie plus tard."]);
    expect(secondesAvantReprise(e, h.maintenant())).toBe(300);
  });

  it("annulé ou terminé : n'avance plus", async () => {
    const h = horloge();
    const g = garmin(h);
    const annule = annulerImport(demarrerImport(DEBUT, DEPART), DEPART);
    expect(annule.statut).toBe("annule");
    const e = await avancerImport(annule, { client: g.client, depot: depotSynchro().depot, budgetMs: 1, maintenant: h.maintenant });
    expect(e).toBe(annule);
    expect(g.listes).toEqual([]);
  });
});

describe("lireEtatImport", () => {
  it("aucun import ou état illisible : null", () => {
    expect(lireEtatImport(undefined)).toBeNull();
    expect(lireEtatImport({})).toBeNull();
    expect(lireEtatImport({ [CHAMP_IMPORT]: { dateDebut: "x" } })).toBeNull();
  });
  it("relit un état enregistré tel quel", () => {
    const e: EtatImport = demarrerImport(DEBUT, DEPART);
    expect(lireEtatImport(JSON.parse(JSON.stringify({ [CHAMP_IMPORT]: e })))).toEqual(e);
  });
});
