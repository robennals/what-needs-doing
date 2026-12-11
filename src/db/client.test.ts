import { describe, it, expect } from "vitest";
import { chooseDatabase } from "@/src/db/client";

describe("chooseDatabase", () => {
  it("uses Neon when DATABASE_URL is set", () => {
    expect(chooseDatabase({ DATABASE_URL: "postgres://x", VERCEL_ENV: "production" })).toBe("neon");
  });

  it("uses the in-memory seed copy locally", () => {
    expect(chooseDatabase({})).toBe("memory");
    expect(chooseDatabase({ VERCEL_ENV: "preview" })).toBe("memory");
  });

  it("refuses to run production without DATABASE_URL", () => {
    expect(() => chooseDatabase({ VERCEL_ENV: "production" })).toThrow(/DATABASE_URL/);
  });
});
