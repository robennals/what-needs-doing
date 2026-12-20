import { afterEach, describe, expect, it } from "vitest";
import { POST } from "./route";

const call = (authorization: string | null, body: unknown = { send: false }) =>
  POST(
    new Request("https://site.org/api/admin/notify", {
      method: "POST",
      headers: authorization ? { authorization } : {},
      body: JSON.stringify(body),
    }),
  );

describe("POST /api/admin/notify", () => {
  afterEach(() => {
    delete process.env.ADMIN_API_SECRET;
  });

  it("refuses requests without the admin secret, and everything when none is set", async () => {
    expect((await call("Bearer anything")).status).toBe(401);
    process.env.ADMIN_API_SECRET = "s3cret";
    expect((await call(null)).status).toBe(401);
    expect((await call("Bearer wrong")).status).toBe(401);
  });

  it("runs a dry run for the admin", async () => {
    process.env.ADMIN_API_SECRET = "s3cret";
    const response = await call("Bearer s3cret");
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ ok: true, text: expect.stringMatching(/Nobody to email|Nothing sent/) });
  });
});
