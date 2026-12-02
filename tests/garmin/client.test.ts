import { describe, expect, it } from "vitest";
import { creerClientGarmin, lireRetryAfter, urlGarmin } from "@/lib/garmin/client";
import type { GestionnaireJeton } from "@/lib/garmin/jeton";
import { fetchSimule } from "./simule";

/** Jeton simulé : « j1 », puis « j2 » après oublier(). */
function jetonSimule() {
  let n = 1;
  let oublis = 0;
  const g: GestionnaireJeton = {
    obtenir: async () => `j${n}`,
    oublier: () => {
      n += 1;
      oublis += 1;
    },
  };
  return { g, oublis: () => oublis };
}

const json = (corps: unknown, status = 200) =>
  new Response(JSON.stringify(corps), { status, headers: { "content-type": "application/json" } });

describe("urlGarmin", () => {
  it("construit l'URL sur l'hôte Garmin", () => {
    expect(urlGarmin("/hrv-service/hrv/daily/2026-11-29/2026-12-01")).toBe(
      "https://personal.connectapi.garmin.com/hrv-service/hrv/daily/2026-11-29/2026-12-01",
    );
  });
  it("refuse un chemin qui ferait sortir de l'hôte", () => {
    expect(() => urlGarmin("//exemple.com/x")).toThrow();
    expect(() => urlGarmin("https://exemple.com/x")).toThrow();
    expect(() => urlGarmin("x")).toThrow();
  });
});

describe("client Garmin", () => {
  it("envoie le jeton en Bearer et lit le JSON", async () => {
    const { g } = jetonSimule();
    const simule = fetchSimule([json([{ activityId: 1 }])]);
    const client = creerClientGarmin({ jeton: g, fetch: simule.fetch });
    const r = await client.appeler("/activitylist-service/activities/search/activities?start=0");
    expect(simule.appels[0]!.entetes.authorization).toBe("Bearer j1");
    expect(simule.appels[0]!.entetes.accept).toBe("application/json");
    expect(r).toEqual({
      pointAcces:
        "https://personal.connectapi.garmin.com/activitylist-service/activities/search/activities?start=0",
      statut: 200,
      typeContenu: "application/json",
      corps: { type: "json", valeur: [{ activityId: 1 }] },
    });
  });

  it("401 : redemande un jeton et réessaie une fois", async () => {
    const { g, oublis } = jetonSimule();
    const simule = fetchSimule([new Response("", { status: 401 }), json({ ok: true })]);
    const r = await creerClientGarmin({ jeton: g, fetch: simule.fetch }).appeler("/a");
    expect(oublis()).toBe(1);
    expect(simule.appels.map((a) => a.entetes.authorization)).toEqual(["Bearer j1", "Bearer j2"]);
    expect(r.statut).toBe(200);
    expect(r.message).toBeUndefined();
  });

  it("401 deux fois : renvoie le code et « Clé Garmin expirée ou invalide »", async () => {
    const { g } = jetonSimule();
    const simule = fetchSimule([new Response("", { status: 401 }), new Response("", { status: 401 })]);
    const r = await creerClientGarmin({ jeton: g, fetch: simule.fetch }).appeler("/a");
    expect(r.statut).toBe(401);
    expect(r.message).toBe("Clé Garmin expirée ou invalide");
    expect(simule.appels).toHaveLength(2);
  });

  it("renvoie les autres codes HTTP tels quels, avec le corps", async () => {
    const { g } = jetonSimule();
    const simule = fetchSimule([new Response("Not found", { status: 404, headers: { "content-type": "text/plain" } })]);
    const r = await creerClientGarmin({ jeton: g, fetch: simule.fetch }).appeler("/inconnu");
    expect(r.statut).toBe(404);
    expect(r.corps).toEqual({ type: "texte", valeur: "Not found" });
  });

  it("429 : renvoie le délai demandé par Garmin (Retry-After en secondes)", async () => {
    const { g, oublis } = jetonSimule();
    const simule = fetchSimule([new Response("", { status: 429, headers: { "retry-after": "120" } })]);
    const r = await creerClientGarmin({ jeton: g, fetch: simule.fetch }).appeler("/a");
    expect(r.statut).toBe(429);
    expect(r.reessayerApresS).toBe(120);
    expect(oublis()).toBe(0);
    expect(simule.appels).toHaveLength(1);
  });

  it("429 sans Retry-After : pas de délai", async () => {
    const { g } = jetonSimule();
    const simule = fetchSimule([new Response("", { status: 429 })]);
    const r = await creerClientGarmin({ jeton: g, fetch: simule.fetch }).appeler("/a");
    expect(r.statut).toBe(429);
    expect(r.reessayerApresS).toBeUndefined();
  });

  it("corps vide", async () => {
    const { g } = jetonSimule();
    const simule = fetchSimule([new Response(null, { status: 204 })]);
    const r = await creerClientGarmin({ jeton: g, fetch: simule.fetch }).appeler("/a");
    expect(r.corps).toEqual({ type: "vide" });
  });

  it("fichier binaire (zip) en base64, avec l'en-tête Accept des fichiers", async () => {
    const { g } = jetonSimule();
    const octets = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0xff]);
    const simule = fetchSimule([new Response(octets, { headers: { "content-type": "application/zip" } })]);
    const r = await creerClientGarmin({ jeton: g, fetch: simule.fetch }).appeler(
      "/download-service/files/activity/123",
      { fichier: true },
    );
    expect(simule.appels[0]!.entetes.accept).toContain("application/zip");
    expect(r.corps).toEqual({ type: "binaire", base64: Buffer.from(octets).toString("base64"), taille: 5 });
  });

  it("erreur réseau → message clair", async () => {
    const { g } = jetonSimule();
    const simule = fetchSimule([new TypeError("fetch failed")]);
    await expect(creerClientGarmin({ jeton: g, fetch: simule.fetch }).appeler("/a")).rejects.toThrow(
      "Garmin injoignable",
    );
  });
});

describe("lireRetryAfter", () => {
  const maintenant = new Date("2026-12-02T15:00:00Z");
  it("secondes", () => expect(lireRetryAfter(" 30 ", maintenant)).toBe(30));
  it("date HTTP", () => expect(lireRetryAfter("Wed, 02 Dec 2026 15:05:00 GMT", maintenant)).toBe(300));
  it("date passée : 0", () => expect(lireRetryAfter("Wed, 02 Dec 2026 14:00:00 GMT", maintenant)).toBe(0));
  it("absent ou illisible", () => {
    expect(lireRetryAfter(null, maintenant)).toBeUndefined();
    expect(lireRetryAfter("bientôt", maintenant)).toBeUndefined();
  });
});
