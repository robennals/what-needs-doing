import { describe, expect, it } from "vitest";
import { addUser } from "@/src/comments/testing";
import { createTestDb } from "@/src/db/client";
import { resolutions, suggestions } from "@/src/db/schema";
import type { EmailMessage } from "@/src/email/send";
import { notifyReport } from "@/src/resolutions/notify";
import { addProblem } from "@/src/graph/testing";
import { runSuggestionsCommand } from "./cli";

async function setup() {
  const db = await createTestDb();
  const problem = await addProblem(db, "homelessness", { title: "End homelessness" });
  await addUser(db, "ann", { name: "Ann" });
  const [row] = await db
    .insert(suggestions)
    .values({ problemId: problem.id, kind: "organization", authorId: "ann", title: "Shelter", url: "https://shelter.org.uk/", body: "Runs hostels.\nAnd campaigns.", moderation: "visible" })
    .returning();
  const output: string[] = [];
  const sent: EmailMessage[] = [];
  const send = async (m: EmailMessage) => {
    sent.push(m);
  };
  const notify = (sendNow: boolean) => notifyReport(db, { send: sendNow, baseUrl: "https://site.org", sender: send });
  const run = (...args: string[]) => runSuggestionsCommand(async () => db, args, (text) => output.push(text), notify);
  return { db, id: row.id, output, run, sent };
}

describe("pnpm suggestions", () => {
  it("lists pending suggestions with everything needed to review them", async () => {
    const { id, output, run } = await setup();
    expect(await run("list")).toBe(0);
    expect(output[0]).toBe(
      [
        `${id}  ${new Date().toISOString().slice(0, 10)}`,
        "  On:     End homelessness (/p/homelessness)",
        "  Org:    Shelter  <https://shelter.org.uk/>",
        "  Why:    Runs hostels.",
        "          And campaigns.",
        "  By:     Ann <ann@example.com>",
      ].join("\n"),
    );
  });

  it("lists as JSON for scripts and agents", async () => {
    const { output, run } = await setup();
    await run("list", "--json");
    expect(JSON.parse(output[0])).toMatchObject([{ title: "Shelter", problem: { slug: "homelessness" } }]);
  });

  it("rejects an unknown command", async () => {
    const { run } = await setup();
    expect(await run("frobnicate")).toBe(1);
  });

  it("lists open suggestions by default, and resolved ones with their reply", async () => {
    const { db, id, output, run } = await setup();
    await db.insert(resolutions).values({ suggestionId: id, outcome: "added", reply: "Added as a page.", links: [{ kind: "problem", slug: "homelessness" }] });
    await run("list");
    expect(output.at(-1)).toBe("No open suggestions.");
    await run("list", "--status", "resolved");
    expect(output.at(-1)).toContain("  Reply:  Added — Added as a page. (member not emailed yet)");
    expect(output.at(-1)).toContain("          → End homelessness (/p/homelessness)");
    await run("list", "--status", "all");
    expect(output.at(-1)).toContain("Shelter");
    expect(await run("list", "--status", "maybe")).toBe(1);
  });

  it("shows who notify would email, and sends only with --send", async () => {
    const { db, id, output, run, sent } = await setup();
    await db.insert(resolutions).values({ suggestionId: id, outcome: "added", reply: "Added." });
    expect(await run("notify")).toBe(0);
    expect(output.at(-1)).toBe("Would email 1 member:\n  Ann <ann@example.com> — 1 reply, on End homelessness\n\nEveryone listed also gets a notification on the site.\nNothing sent. Re-run with --send to send.");
    expect(sent).toEqual([]);
    expect(await run("notify", "--send")).toBe(0);
    expect(sent.map((m) => m.to)).toEqual(["ann@example.com"]);
    expect(output.at(-1)).toBe("Emailed 1 member. Notified 1 member on the site.");
    await run("notify");
    expect(output.at(-1)).toBe("Nobody to email.");
  });

  it("no longer approves or rejects: that's done in seed/resolutions.ts", async () => {
    const { id, run } = await setup();
    expect(await run("approve", id)).toBe(1);
  });

  it("won't send emails whose links point at this computer", async () => {
    const { db, id, sent } = await setup();
    await db.insert(resolutions).values({ suggestionId: id, outcome: "added", reply: "Added." });
    expect(await notifyReport(db, { send: true, baseUrl: "http://localhost:3000" })).toMatchObject({ ok: false, text: expect.stringContaining("BETTER_AUTH_URL") });
    expect(sent).toEqual([]);
  });

  it("notify prints the report and fails when it did", async () => {
    const output: string[] = [];
    const failing = async () => ({ ok: false, text: "Set ADMIN_API_SECRET." });
    const noDb = () => Promise.reject(new Error("notify must not open the database"));
    expect(await runSuggestionsCommand(noDb, ["notify"], (t) => output.push(t), failing)).toBe(1);
    expect(output).toEqual(["Set ADMIN_API_SECRET."]);
  });

});
