import { describe, expect, it } from "vitest";
import { verifierSecretCron } from "@/lib/garmin/secret-cron";

describe("verifierSecretCron", () => {
  it("accepte l'en-tête envoyé par Vercel Cron", () => {
    expect(verifierSecretCron("Bearer s3cret", "s3cret")).toBe("ok");
  });

  it("refuse un secret absent ou faux", () => {
    expect(verifierSecretCron(null, "s3cret")).toBe("refuse");
    expect(verifierSecretCron("Bearer autre", "s3cret")).toBe("refuse");
    expect(verifierSecretCron("s3cret", "s3cret")).toBe("refuse");
    expect(verifierSecretCron("Bearer s3cret ", "s3cret")).toBe("refuse");
  });

  it("CRON_SECRET non défini : jamais accepté", () => {
    expect(verifierSecretCron("Bearer ", undefined)).toBe("non-configure");
    expect(verifierSecretCron("Bearer undefined", undefined)).toBe("non-configure");
    expect(verifierSecretCron("Bearer ", "  ")).toBe("non-configure");
  });
});
