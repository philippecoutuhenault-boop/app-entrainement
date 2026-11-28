import { describe, expect, it } from "vitest";
import { ajusterBorne, calculerZones, type ValeursSeuil } from "@/lib/metrics/zones";
import { organiserParSport } from "@/lib/seuils/organiser";
import type { SeuilAvecZones } from "@/lib/seuils/types";
import { validerNouveauSeuil, type NouveauSeuil } from "@/lib/seuils/validation";

const VIDE: ValeursSeuil = {
  fcMax: null,
  lt1Fc: null,
  lt2Fc: null,
  lt1Kmh: null,
  lt2Kmh: null,
  ftpW: null,
  cssS100m: null,
};

const course = (valeurs: Partial<ValeursSeuil> = {}): NouveauSeuil => {
  const v = { ...VIDE, fcMax: 198, lt1Fc: 160, lt2Fc: 180, lt1Kmh: 14, lt2Kmh: 17, ...valeurs };
  return {
    sport: "course",
    dateEffet: "2027-01-15",
    valeurs: v,
    zones: calculerZones("course", v),
    source: " Test lactate ",
    notes: "",
  };
};

describe("validerNouveauSeuil", () => {
  it("accepte un seuil de course complet et prépare les paramètres SQL", () => {
    const r = validerNouveauSeuil(course());
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.parametres.p_seuil).toMatchObject({
      sport: "course",
      date_effet: "2027-01-15",
      lt1_fc: 160,
      lt2_allure_kmh: 17,
      ftp_w: null,
      source: "Test lactate",
      notes: null,
    });
    expect(r.parametres.p_zones).toHaveLength(10);
  });

  it("accepte des zones ajustées à la main si elles restent contiguës", () => {
    const e = course();
    e.zones = ajusterBorne(e.zones, "fc", 2, "max", 158);
    expect(validerNouveauSeuil(e).ok).toBe(true);
  });

  it("refuse des zones incohérentes", () => {
    const e = course();
    e.zones = e.zones.map((z) => (z.type === "fc" && z.numero === 3 ? { ...z, min: 170 } : z));
    expect(validerNouveauSeuil(e)).toMatchObject({ ok: false });
  });

  it("refuse des seuils incohérents ou une date invalide", () => {
    expect(validerNouveauSeuil(course({ lt1Fc: 185 })).ok).toBe(false);
    expect(validerNouveauSeuil(course({ lt2Kmh: 13 })).ok).toBe(false);
    expect(validerNouveauSeuil({ ...course(), dateEffet: "2027-13-01" }).ok).toBe(false);
  });

  it("refuse des zones manquantes ou d'un type non prévu", () => {
    expect(validerNouveauSeuil({ ...course(), zones: [] }).ok).toBe(false);
    const v = { ...VIDE, ftpW: 287 };
    const velo: NouveauSeuil = { ...course(), sport: "velo", valeurs: v, zones: calculerZones("course", course().valeurs) };
    expect(validerNouveauSeuil(velo).ok).toBe(false);
  });

  it("vélo : FTP seule ou avec FC estimée", () => {
    const v = { ...VIDE, ftpW: 300 };
    const r = validerNouveauSeuil({ ...course(), sport: "velo", valeurs: v, zones: calculerZones("velo", v) });
    expect(r.ok).toBe(true);
    const v2 = { ...v, fcMax: 198, lt1Fc: 152, lt2Fc: 172 };
    const r2 = validerNouveauSeuil({
      ...course(),
      sport: "velo",
      valeurs: v2,
      zones: calculerZones("velo", v2, { fcEstimee: true }),
    });
    expect(r2.ok && r2.parametres.p_zones.filter((z) => z.estimee)).toHaveLength(5);
  });

  it("natation : CSS obligatoire, aucune zone", () => {
    const n = (css: number | null): NouveauSeuil => ({
      ...course(),
      sport: "natation",
      valeurs: { ...VIDE, cssS100m: css },
      zones: [],
    });
    expect(validerNouveauSeuil(n(95)).ok).toBe(true);
    expect(validerNouveauSeuil(n(null)).ok).toBe(false);
  });
});

describe("organiserParSport", () => {
  const s = (sport: string, dateEffet: string): SeuilAvecZones => ({
    seuil: { ...VIDE, id: `${sport}-${dateEffet}`, sport: sport as "course", dateEffet, source: null, notes: null },
    zones: { fc: [], allure: [], puissance: [] },
  });

  it("donne le seuil en vigueur et l'historique du plus récent au plus ancien", () => {
    const r = organiserParSport(
      [s("course", "2026-04-01"), s("course", "2027-01-15"), s("course", "2026-10-01"), s("trail", "2026-12-01"), s("velo", "2026-04-01")],
      "2026-11-28",
    );
    expect(r.course.historique.map((x) => x.seuil.dateEffet)).toEqual([
      "2027-01-15",
      "2026-10-01",
      "2026-04-01",
    ]);
    expect(r.course.enVigueur?.seuil.dateEffet).toBe("2026-10-01");
    expect(r.velo.enVigueur?.seuil.dateEffet).toBe("2026-04-01");
    expect(r.natation).toEqual({ enVigueur: null, historique: [] });
  });
});
