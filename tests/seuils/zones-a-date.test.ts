import { describe, expect, it } from "vitest";
import { seuilEnVigueur, trierDuPlusRecent } from "@/lib/metrics/seuil-en-vigueur";
import { getZonesAt } from "@/lib/seuils/zones-a-date";
import { clientEnErreur, clientSimule } from "./client-simule";

// Deux seuils de course : avril 2026 (seed), puis un nouveau test au 2027-01-15.
const ligneZonesFc = (z1: number, z2: number, z3: number, z4: number, z5: number, max: number) =>
  [z1, z2, z3, z4, z5].map((min, i, t) => ({
    type: "fc",
    numero: i + 1,
    min,
    max: i < 4 ? t[i + 1]! - 1 : max,
    estimee: false,
  }));

const AVRIL = {
  id: "s-avril",
  sport: "course",
  date_effet: "2026-04-01",
  fc_max: 198,
  lt1_fc: 160,
  lt2_fc: 180,
  lt1_allure_kmh: "14.00", // les colonnes numeric peuvent arriver en texte
  lt2_allure_kmh: "17.00",
  ftp_w: null,
  css_s_100m: null,
  source: "Test lactate, avril 2026",
  notes: null,
  zones: [
    ...ligneZonesFc(120, 140, 161, 175, 183, 198).reverse(),
    { type: "allure", numero: 1, min: null, max: "12.50", estimee: false },
  ],
};

const JANVIER = {
  ...AVRIL,
  id: "s-janvier",
  date_effet: "2027-01-15",
  lt1_fc: 164,
  lt2_fc: 183,
  source: "Test lactate, janvier 2027",
  zones: ligneZonesFc(124, 144, 165, 178, 186, 198),
};

const VELO = { ...AVRIL, id: "s-velo", sport: "velo", date_effet: "2026-12-01", zones: [] };

const tables = { thresholds: [AVRIL, JANVIER, VELO] };

describe("seuilEnVigueur (pur)", () => {
  const seuils = [
    { dateEffet: "2027-01-15", nom: "janvier" },
    { dateEffet: "2026-04-01", nom: "avril" },
  ];

  it("avant le premier seuil : aucun", () => {
    expect(seuilEnVigueur(seuils, "2026-03-31")).toBeNull();
  });

  it("avant, pendant et après le changement", () => {
    expect(seuilEnVigueur(seuils, "2027-01-14")?.nom).toBe("avril");
    expect(seuilEnVigueur(seuils, "2027-01-15")?.nom).toBe("janvier");
    expect(seuilEnVigueur(seuils, "2027-06-01")?.nom).toBe("janvier");
  });

  it("trie du plus récent au plus ancien", () => {
    const tries = trierDuPlusRecent([{ dateEffet: "2026-04-01" }, { dateEffet: "2027-01-15" }]);
    expect(tries.map((s) => s.dateEffet)).toEqual(["2027-01-15", "2026-04-01"]);
  });
});

describe("getZonesAt", () => {
  it("avant le premier seuil : null", async () => {
    const { client } = clientSimule(tables);
    expect(await getZonesAt("course", "2026-03-31", client)).toBeNull();
  });

  it("la veille du changement : ancien seuil et ses zones", async () => {
    const { client } = clientSimule(tables);
    const r = await getZonesAt("course", "2027-01-14", client);
    expect(r?.seuil.id).toBe("s-avril");
    expect(r?.seuil.lt1Kmh).toBe(14);
    expect(r?.zones.fc.map((z) => [z.numero, z.min, z.max])).toEqual([
      [1, 120, 139],
      [2, 140, 160],
      [3, 161, 174],
      [4, 175, 182],
      [5, 183, 198],
    ]);
    expect(r?.zones.allure[0]).toEqual({
      type: "allure",
      numero: 1,
      min: null,
      max: 12.5,
      estimee: false,
    });
    expect(r?.zones.puissance).toEqual([]);
  });

  it("le jour même du changement : nouveau seuil", async () => {
    const { client } = clientSimule(tables);
    const r = await getZonesAt("course", "2027-01-15", client);
    expect(r?.seuil.id).toBe("s-janvier");
    expect(r?.zones.fc[0]).toMatchObject({ min: 124, max: 143 });
  });

  it("après le changement : nouveau seuil", async () => {
    const { client } = clientSimule(tables);
    expect((await getZonesAt("course", "2027-09-01", client))?.seuil.id).toBe("s-janvier");
  });

  it("filtre par sport", async () => {
    const { client, appels } = clientSimule(tables);
    expect((await getZonesAt("velo", "2027-01-20", client))?.seuil.id).toBe("s-velo");
    expect(await getZonesAt("natation", "2027-01-20", client)).toBeNull();
    expect(appels[0]).toEqual({
      table: "thresholds",
      filtres: ["sport=velo", "date_effet<=2027-01-20"],
    });
  });

  it("accepte un instant et prend le jour à Toronto", async () => {
    const { client } = clientSimule(tables);
    // 2027-01-15 03:30 UTC = 2027-01-14 22:30 à Toronto : encore l'ancien seuil.
    const r = await getZonesAt("course", new Date("2027-01-15T03:30:00Z"), client);
    expect(r?.seuil.id).toBe("s-avril");
  });

  it("refuse une date invalide et remonte les erreurs de lecture", async () => {
    const { client } = clientSimule(tables);
    await expect(getZonesAt("course", "2027-02-30", client)).rejects.toThrow(RangeError);
    await expect(getZonesAt("course", "2027-01-15", clientEnErreur("panne"))).rejects.toThrow(
      /panne/,
    );
  });
});
