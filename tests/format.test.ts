import { describe, expect, it } from "vitest";
import { formaterDenivele, formaterDistance, formaterDuree, formaterHeure } from "@/lib/format";

describe("format", () => {
  it("durée h:mm:ss", () => {
    expect(formaterDuree(2525)).toBe("0:42:05");
    expect(formaterDuree(5207)).toBe("1:26:47");
    expect(formaterDuree(2532.4)).toBe("0:42:12");
  });

  it("distance en km, virgule décimale", () => {
    expect(formaterDistance(9355.07)).toBe("9,36 km");
    expect(formaterDistance(null)).toBe("—");
  });

  it("dénivelé en m", () => {
    expect(formaterDenivele(31.6)).toBe("32 m");
    expect(formaterDenivele(null)).toBe("—");
  });

  it("heure locale de Toronto", () => {
    expect(formaterHeure(new Date("2026-11-19T19:37:33Z"))).toBe("14 h 37");
  });
});
