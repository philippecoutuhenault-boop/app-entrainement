import { describe, expect, it } from "vitest";
import { ErreurGarmin } from "@/lib/garmin/erreur";
import { creerGestionnaireJeton, expirationJwt, URL_JETON } from "@/lib/garmin/jeton";
import { fetchSimule, jwt } from "./simule";

const T0 = Date.UTC(2026, 11, 1, 12, 0, 0);

function gestionnaire(reponses: Parameters<typeof fetchSimule>[0], horloge = { t: T0 }) {
  const simule = fetchSimule(reponses);
  const g = creerGestionnaireJeton({
    lireCle: () => "cle-test",
    fetch: simule.fetch,
    maintenant: () => horloge.t,
  });
  return { g, appels: simule.appels, horloge };
}

describe("expirationJwt", () => {
  it("lit exp en millisecondes", () => {
    expect(expirationJwt(jwt(1_800_000_000))).toBe(1_800_000_000_000);
  });
  it("renvoie null pour un texte qui n'est pas un JWT", () => {
    expect(expirationJwt("abc")).toBeNull();
    expect(expirationJwt("a.%%%.c")).toBeNull();
  });
});

describe("gestionnaire de jeton Garmin", () => {
  it("demande le jeton par POST avec l'en-tête ApiKey et lit le texte brut", async () => {
    const jeton = jwt(T0 / 1000 + 24 * 3600);
    const { g, appels } = gestionnaire([new Response(`${jeton}\n`)]);
    await expect(g.obtenir()).resolves.toBe(jeton);
    expect(appels).toHaveLength(1);
    expect(appels[0]!.url).toBe(URL_JETON);
    expect(URL_JETON).toBe(
      "https://personal.connectapi.garmin.com/personalapitoken-service/personal-api/personal-api-key/token",
    );
    expect(appels[0]!.methode).toBe("POST");
    expect(appels[0]!.entetes.authorization).toBe("ApiKey cle-test");
  });

  it("garde le jeton en mémoire tant qu'il reste plus d'une heure", async () => {
    const jeton = jwt(T0 / 1000 + 24 * 3600);
    const { g, appels, horloge } = gestionnaire([new Response(jeton), new Response(jwt(T0 / 1000 + 48 * 3600))]);
    await g.obtenir();
    horloge.t = T0 + 22 * 3600 * 1000;
    await expect(g.obtenir()).resolves.toBe(jeton);
    expect(appels).toHaveLength(1);
    horloge.t = T0 + 23.5 * 3600 * 1000;
    await expect(g.obtenir()).resolves.not.toBe(jeton);
    expect(appels).toHaveLength(2);
  });

  it("compte 24 h quand le jeton n'a pas d'expiration lisible", async () => {
    const { g, appels, horloge } = gestionnaire([new Response("opaque"), new Response("opaque-2")]);
    await g.obtenir();
    horloge.t = T0 + 22 * 3600 * 1000;
    await expect(g.obtenir()).resolves.toBe("opaque");
    horloge.t = T0 + 23.5 * 3600 * 1000;
    await expect(g.obtenir()).resolves.toBe("opaque-2");
    expect(appels).toHaveLength(2);
  });

  it("ne fait qu'une demande pour des appels simultanés", async () => {
    const { g, appels } = gestionnaire([new Response("j")]);
    const [a, b] = await Promise.all([g.obtenir(), g.obtenir()]);
    expect(a).toBe("j");
    expect(b).toBe("j");
    expect(appels).toHaveLength(1);
  });

  it("oublier() force une nouvelle demande", async () => {
    const { g, appels } = gestionnaire([new Response("j1"), new Response("j2")]);
    await g.obtenir();
    g.oublier();
    await expect(g.obtenir()).resolves.toBe("j2");
    expect(appels).toHaveLength(2);
  });

  it("401 → « Clé Garmin expirée ou invalide »", async () => {
    const { g } = gestionnaire([new Response("", { status: 401 })]);
    const erreur = await g.obtenir().catch((e: unknown) => e);
    expect(erreur).toBeInstanceOf(ErreurGarmin);
    expect((erreur as ErreurGarmin).message).toBe("Clé Garmin expirée ou invalide");
    expect((erreur as ErreurGarmin).statut).toBe(401);
  });

  it("après un refus, la demande suivante repart de zéro", async () => {
    const { g } = gestionnaire([new Response("", { status: 401 }), new Response("j")]);
    await expect(g.obtenir()).rejects.toThrow("Clé Garmin expirée ou invalide");
    await expect(g.obtenir()).resolves.toBe("j");
  });

  it("autre erreur HTTP ou réseau → message clair", async () => {
    const { g } = gestionnaire([new Response("", { status: 500 }), new TypeError("fetch failed")]);
    await expect(g.obtenir()).rejects.toThrow("HTTP 500");
    await expect(g.obtenir()).rejects.toThrow("Garmin injoignable");
  });

  it("clé absente : l'erreur de lecture remonte sans appel réseau", async () => {
    const simule = fetchSimule([]);
    const g = creerGestionnaireJeton({
      lireCle: () => {
        throw new ErreurGarmin("Variable manquante : GARMIN_API_KEY (voir .env.example).");
      },
      fetch: simule.fetch,
    });
    await expect(g.obtenir()).rejects.toThrow("GARMIN_API_KEY");
    expect(simule.appels).toHaveLength(0);
  });
});
