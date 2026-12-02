import { describe, expect, it } from "vitest";
import { cellule, colonnesDe, estTableExport, nomFichier, versCsv } from "@/lib/export/csv";

describe("export CSV", () => {
  it("échappe guillemets, virgules et retours de ligne", () => {
    expect(cellule('15 km des "Pichous", test')).toBe('"15 km des ""Pichous"", test"');
    expect(cellule("ligne 1\nligne 2")).toBe('"ligne 1\nligne 2"');
    expect(cellule("simple")).toBe("simple");
  });

  it("null vide, nombres et booléens en texte, jsonb en JSON", () => {
    expect(cellule(null)).toBe("");
    expect(cellule(undefined)).toBe("");
    expect(cellule(12.5)).toBe("12.5");
    expect(cellule(false)).toBe("false");
    expect(cellule({ fc: { "1": 600 } })).toBe('"{""fc"":{""1"":600}}"');
  });

  it("BOM UTF-8, en-tête, CRLF; user_id exclu", () => {
    const csv = versCsv([
      { id: "a", user_id: "u", nom: "Trail été", date: "2027-09-01" },
      { id: "b", user_id: "u", nom: null, date: "2027-10-01" },
    ]);
    expect(csv).toBe("﻿id,nom,date\r\na,Trail été,2027-09-01\r\nb,,2027-10-01\r\n");
  });

  it("table vide : BOM et rien d'autre (pas de colonnes connues)", () => {
    expect(colonnesDe([])).toEqual([]);
    expect(versCsv([])).toBe("﻿\r\n");
  });

  it("liste blanche des tables et nom du fichier", () => {
    expect(estTableExport("activities")).toBe(true);
    expect(estTableExport("activity_streams")).toBe(false);
    expect(estTableExport("auth.users")).toBe(false);
    expect(nomFichier("races", "2026-12-02")).toBe("races-2026-12-02.csv");
  });
});
