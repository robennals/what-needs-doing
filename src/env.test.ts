import { afterEach, describe, expect, it } from "vitest";
import { authSecret, isLocalMode } from "./env";

describe("local mode", () => {
  afterEach(() => {
    delete process.env.DATABASE_URL;
    delete process.env.BETTER_AUTH_SECRET;
  });

  it("is on only without a database address", () => {
    expect(isLocalMode()).toBe(true);
    process.env.DATABASE_URL = "postgres://x";
    expect(isLocalMode()).toBe(false);
  });

  it("needs a real secret once a database is configured", () => {
    expect(authSecret()).toBeTruthy();
    process.env.DATABASE_URL = "postgres://x";
    expect(() => authSecret()).toThrow("BETTER_AUTH_SECRET must be set");
    process.env.BETTER_AUTH_SECRET = "s3cret";
    expect(authSecret()).toBe("s3cret");
  });
});
