import { describe, expect, it } from "vitest";
import { aujourdhui, dateLocale, estDateValide } from "@/lib/dates";

describe("dates (America/Toronto)", () => {
  it("prend le jour local de Toronto, pas celui d'UTC", () => {
    // 2026-11-29 04:30 UTC = 2026-11-28 23:30 à Toronto (UTC−5 en hiver).
    expect(aujourdhui(new Date("2026-11-29T04:30:00Z"))).toBe("2026-11-28");
    expect(aujourdhui(new Date("2026-11-29T05:00:00Z"))).toBe("2026-11-29");
    // Été (UTC−4).
    expect(dateLocale(new Date("2026-07-01T03:59:00Z"))).toBe("2026-06-30");
  });

  it("valide le format AAAA-MM-JJ et le calendrier", () => {
    expect(estDateValide("2026-04-01")).toBe(true);
    expect(estDateValide("2028-02-29")).toBe(true);
    expect(estDateValide("2027-02-29")).toBe(false);
    expect(estDateValide("2026-4-1")).toBe(false);
    expect(estDateValide("")).toBe(false);
  });
});
