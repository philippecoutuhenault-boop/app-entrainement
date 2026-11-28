import { describe, expect, it } from "vitest";

import { cn } from "@/lib/utils";

// Test bidon : valide la chaîne Vitest + TypeScript + alias « @/ ».
describe("chaîne de tests", () => {
  it("exécute un test simple", () => {
    expect(1 + 1).toBe(2);
  });

  it("résout l'alias @/ vers lib/", () => {
    expect(cn("px-2", "px-4")).toBe("px-4");
  });
});
