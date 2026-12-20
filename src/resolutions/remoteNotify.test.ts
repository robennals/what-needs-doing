import { describe, expect, it } from "vitest";
import { remoteNotify } from "./remoteNotify";

const site = "https://site.org";

describe("remoteNotify", () => {
  it("posts to the site's notify endpoint with the secret, and returns its report", async () => {
    const calls: [string, RequestInit][] = [];
    const fetchFn = async (url: string | URL | Request, init?: RequestInit) => {
      calls.push([String(url), init!]);
      return Response.json({ ok: true, text: "Emailed 2 members." });
    };
    expect(await remoteNotify({ siteUrl: site, secret: "s3cret", send: true }, fetchFn)).toEqual({ ok: true, text: "Emailed 2 members." });
    expect(calls[0][0]).toBe("https://site.org/api/admin/notify");
    expect(calls[0][1].headers).toMatchObject({ authorization: "Bearer s3cret" });
    expect(calls[0][1].body).toBe('{"send":true}');
  });

  it("explains a missing secret, a refused secret, and a site without the endpoint", async () => {
    const never = async () => {
      throw new Error("should not be called");
    };
    expect((await remoteNotify({ siteUrl: site, secret: undefined, send: false }, never)).text).toContain("Set ADMIN_API_SECRET");
    const refused = await remoteNotify({ siteUrl: site, secret: "x", send: false }, async () => new Response("Unauthorized", { status: 401 }));
    expect(refused).toMatchObject({ ok: false, text: expect.stringContaining("refused ADMIN_API_SECRET") });
    const missing = await remoteNotify({ siteUrl: site, secret: "x", send: false }, async () => new Response("<html>", { status: 404 }));
    expect(missing).toMatchObject({ ok: false, text: expect.stringContaining("answered 404") });
  });
});
