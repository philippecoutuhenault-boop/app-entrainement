import { describe, expect, it } from "vitest";
import { sTss, vitesseCssMs } from "@/lib/metrics/charge/natation";
import { sessionRpe } from "@/lib/metrics/charge/rpe";

const proche = (v: number, attendu: number) => expect(Math.abs(v - attendu)).toBeLessThanOrEqual(0.5);

describe("sTSS", () => {
  const CSS = 90; // s / 100 m
  it("1 h à la CSS → 100", () => proche(sTss(3600, vitesseCssMs(CSS), CSS), 100));
  it("1 h à 90 % de la CSS → 72,9", () => proche(sTss(3600, 0.9 * vitesseCssMs(CSS), CSS), 72.9));
  it("CSS absente → 0", () => expect(sTss(3600, 1, 0)).toBe(0));
});

describe("Session-RPE", () => {
  it("60 min à RPE 6 → 72 (k = 0,2)", () => proche(sessionRpe(60, 6), 72));
  it("k réglable", () => proche(sessionRpe(60, 6, 0.25), 90));
});
