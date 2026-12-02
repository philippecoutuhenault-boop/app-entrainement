import { readFileSync } from "node:fs";
import { zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { creerClientGarmin } from "@/lib/garmin/client";
import { MESSAGE_CLE_REFUSEE } from "@/lib/garmin/erreur";
import { creerGestionnaireJeton, type Fetch } from "@/lib/garmin/jeton";
import type { ValeursSante } from "@/lib/garmin/lecture";
import { synchroniser, type DepotSynchro } from "@/lib/garmin/synchro";
import { depotMemoire } from "../activites/depot-memoire";
import { CHEMIN_FIT_COURSE, fixtures, ID_COURSE_29 } from "./fixtures";
import { jwt } from "./simule";

/** 2026-12-01 16:00 à Toronto : période 2026-11-29 → 2026-12-01, comme les fixtures. */
const MAINTENANT = new Date("2026-12-01T21:00:00Z");
const fit = new Uint8Array(readFileSync(CHEMIN_FIT_COURSE));
const zipCourse = zipSync({ [`${ID_COURSE_29}_ACTIVITY.fit`]: fit });

const json = (corps: unknown, status = 200) =>
  new Response(JSON.stringify(corps), { status, headers: { "content-type": "application/json" } });
const zip = (octets: Uint8Array) =>
  new Response(Buffer.from(octets), { status: 200, headers: { "content-type": "application/zip" } });
const vide = (status: number) => new Response(null, { status });

/** Liste réduite à la course du 2026-11-29 (le seul .FIT disponible en fixture). */
const listeCourse = () =>
  (fixtures.activites() as { activityId: number }[]).filter((a) => String(a.activityId) === ID_COURSE_29);

type Route = (url: URL) => Response | undefined;

/** Faux Garmin : jeton, puis réponses par chemin. Note les chemins appelés. */
function garmin(routes: Partial<Record<string, () => Response>> = {}, refuserJeton = false) {
  const appels: string[] = [];
  const parDefaut: Record<string, () => Response> = {
    "/activitylist-service/": () => json(listeCourse()),
    [`/download-service/files/activity/${ID_COURSE_29}`]: () => zip(zipCourse),
    "/usersummary-service/": () => json(fixtures.resume()),
    "/sleep-service/": () => json(fixtures.sommeil()),
    "/hrv-service/": () => json(fixtures.vfc()),
  };
  const toutes = { ...parDefaut, ...routes };
  const route: Route = (url) => {
    const cle = Object.keys(toutes).find((p) => url.pathname.startsWith(p));
    return cle ? toutes[cle]?.() : undefined;
  };
  const fetchFn = (async (entree: string | URL | Request) => {
    const url = new URL(String(entree));
    if (url.pathname.startsWith("/personalapitoken-service/")) {
      return refuserJeton ? vide(401) : new Response(jwt(Math.floor(MAINTENANT.getTime() / 1000) + 86_400));
    }
    appels.push(url.pathname);
    return route(url) ?? vide(404);
  }) as Fetch;
  const jeton = creerGestionnaireJeton({ lireCle: () => "cle", fetch: fetchFn, maintenant: () => MAINTENANT.getTime() });
  return { client: creerClientGarmin({ jeton, fetch: fetchFn }), appels };
}

/** Dépôt de synchro en mémoire : activités (règle 60 s) + wellness_daily (une ligne par date). */
function depotSynchro(existantes: Parameters<typeof depotMemoire>[0] = []) {
  const m = depotMemoire(existantes);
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

const lancer = (client: ReturnType<typeof garmin>["client"], depot: DepotSynchro) =>
  synchroniser({ client, depot, declencheur: "cron", maintenant: () => MAINTENANT });

describe("synchro Garmin (fixtures réels)", () => {
  it("importe l'activité et remplit la santé des 3 jours", async () => {
    const g = garmin();
    const d = depotSynchro();
    const r = await lancer(g.client, d.depot);

    expect(r.erreurs).toEqual([]);
    expect(r.cleRefusee).toBe(false);
    expect(r.periode).toEqual({ debut: "2026-11-29", fin: "2026-12-01" });
    expect(r.activites).toEqual({ ajoutees: 1, doublons: 0, dejaSynchronisees: 0 });
    expect(d.activites[0]).toMatchObject({ source: "garmin", id_externe: ID_COURSE_29, sport: "course" });
    expect(d.activites[0]?.debut.toISOString()).toBe("2026-11-29T18:42:34.000Z");

    expect(r.journees).toEqual({ ajoutees: 3, misesAJour: 0 });
    expect(d.sante.get("2026-11-30")).toEqual({
      fc_repos: 43,
      stress_moy: 20,
      body_battery_max: 100,
      body_battery_min: 32,
      sommeil_duree_s: 26580,
      sommeil_score: 70,
      vfc_rmssd: 88,
    });
  });

  it.each([
    ["virtual_run", "course", "virtuel"],
    ["virtual_ride", "home_trainer", "virtuel"],
    ["sport_garmin_inconnu", "course", null],
  ])("type Garmin %s : enregistré (%s / %s), nom d'origine gardé", async (typeKey, sport, sousSport) => {
    const liste = listeCourse().map((a) => ({ ...a, activityType: { typeKey } }));
    const d = depotSynchro();
    const r = await lancer(garmin({ "/activitylist-service/": () => json(liste) }).client, d.depot);
    expect(r.erreurs).toEqual([]);
    expect(r.activites.ajoutees).toBe(1);
    expect(d.activites[0]).toMatchObject({ sport, sous_sport: sousSport, sport_origine: typeKey });
  });

  it("une activité déjà importée par .FIT n'est pas dupliquée", async () => {
    // Le même .FIT importé à la main en 1d : source « fit », début identique.
    const d = depotSynchro([
      { source: "fit", id_externe: "sha-du-fichier", debut: new Date("2026-11-29T18:42:34Z"), sport: "course" },
    ]);
    const r = await lancer(garmin().client, d.depot);

    expect(r.erreurs).toEqual([]);
    expect(r.activites).toEqual({ ajoutees: 0, doublons: 1, dejaSynchronisees: 0 });
    expect(d.activites).toHaveLength(1);
    expect(d.televersements).toEqual([]);
  });

  it("deuxième synchro : rien de dupliqué, l'activité n'est pas retéléchargée, les journées sont mises à jour", async () => {
    const d = depotSynchro();
    await lancer(garmin().client, d.depot);
    const g = garmin();
    const r = await lancer(g.client, d.depot);

    expect(r.activites).toEqual({ ajoutees: 0, doublons: 0, dejaSynchronisees: 1 });
    expect(g.appels.some((p) => p.startsWith("/download-service/"))).toBe(false);
    expect(r.journees).toEqual({ ajoutees: 0, misesAJour: 3 });
    expect(d.activites).toHaveLength(1);
    expect(d.sante.size).toBe(3);
  });

  it("appelle les mêmes adresses que le Diagnostic Garmin", async () => {
    const g = garmin();
    await lancer(g.client, depotSynchro().depot);
    expect(g.appels).toEqual([
      "/activitylist-service/activities/search/activities",
      `/download-service/files/activity/${ID_COURSE_29}`,
      "/usersummary-service/v2/dailysummaries",
      "/sleep-service/sleep/dailySleepSummariesByDate",
      "/hrv-service/hrv/daily/2026-11-29/2026-12-01",
    ]);
  });

  it("erreur 401 : « Clé Garmin expirée ou invalide », synchro arrêtée", async () => {
    const g = garmin({ "/activitylist-service/": () => vide(401) });
    const d = depotSynchro();
    const r = await lancer(g.client, d.depot);

    expect(r.cleRefusee).toBe(true);
    expect(r.erreurs).toEqual([MESSAGE_CLE_REFUSEE]);
    expect(r.activites.ajoutees).toBe(0);
    expect(r.journees).toEqual({ ajoutees: 0, misesAJour: 0 });
    expect(d.sante.size).toBe(0);
  });

  it("clé refusée dès la demande de jeton : même message", async () => {
    const r = await lancer(garmin({}, true).client, depotSynchro().depot);
    expect(r.cleRefusee).toBe(true);
    expect(r.erreurs).toEqual([MESSAGE_CLE_REFUSEE]);
  });

  it("un zip corrompu n'empêche pas la santé", async () => {
    const g = garmin({
      [`/download-service/files/activity/${ID_COURSE_29}`]: () => zip(zipCourse.slice(0, 100)),
    });
    const r = await lancer(g.client, depotSynchro().depot);

    expect(r.erreurs).toEqual([`Activité 2026-11-29 running (${ID_COURSE_29}) : Le zip reçu de Garmin est illisible.`]);
    expect(r.cleRefusee).toBe(false);
    expect(r.journees.ajoutees).toBe(3);
  });

  it("un point d'accès de santé en erreur : les autres sont quand même enregistrés", async () => {
    const r = await lancer(garmin({ "/hrv-service/": () => vide(500) }).client, depotSynchro().depot);
    expect(r.erreurs).toEqual(["VFC : réponse inattendue de Garmin (HTTP 500)."]);
    expect(r.journees.ajoutees).toBe(3);
  });

  it("VFC en HTTP 204 (pas de données) : aucune erreur, le reste est enregistré", async () => {
    const r = await lancer(garmin({ "/hrv-service/": () => vide(204) }).client, depotSynchro().depot);
    expect(r.erreurs).toEqual([]);
    expect(r.journees.ajoutees).toBe(3);
  });

  it("liste d'activités en HTTP 204 ou corps vide : aucune activité, aucune erreur", async () => {
    for (const reponse of [() => vide(204), () => new Response("", { status: 200 })]) {
      const r = await lancer(garmin({ "/activitylist-service/": reponse }).client, depotSynchro().depot);
      expect(r.erreurs).toEqual([]);
      expect(r.activites).toEqual({ ajoutees: 0, doublons: 0, dejaSynchronisees: 0 });
    }
  });

  it("Garmin injoignable : message lisible", async () => {
    const g = garmin({
      "/activitylist-service/": () => {
        throw new TypeError("fetch failed");
      },
    });
    const r = await lancer(g.client, depotSynchro().depot);
    expect(r.cleRefusee).toBe(false);
    expect(r.erreurs).toEqual(["Garmin injoignable. Réessaie plus tard."]);
  });

  it("liste d'activités de plus de 20 : lit les pages suivantes", async () => {
    const page = (n: number, depart: number) =>
      Array.from({ length: n }, (_, i) => ({
        activityId: 9_000_000 + depart + i,
        startTimeGMT: "2026-11-30 12:00:00",
        activityType: { typeKey: "running" },
      }));
    const appelsListe: string[] = [];
    const g = garmin({
      "/activitylist-service/": () => {
        appelsListe.push("x");
        return json(appelsListe.length === 1 ? page(20, 0) : page(3, 20));
      },
    });
    const d = depotSynchro([]);
    // Toutes déjà synchronisées : on vérifie seulement la lecture des pages.
    d.depot.idsGarminConnus = async (ids) => new Set(ids);
    const r = await lancer(g.client, d.depot);
    expect(appelsListe).toHaveLength(2);
    expect(r.activites.dejaSynchronisees).toBe(23);
  });

  it("erreur 429 : notée, la synchro quotidienne ne plante pas", async () => {
    const g = garmin({ "/activitylist-service/": () => new Response("", { status: 429, headers: { "retry-after": "60" } }) });
    const r = await lancer(g.client, depotSynchro().depot);
    expect(r.cleRefusee).toBe(false);
    expect(r.erreurs).toEqual(["Garmin limite les appels (erreur 429). Réessaie plus tard."]);
  });
});
