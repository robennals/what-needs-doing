import { describe, expect, it } from "vitest";
import { addComment, addUser } from "@/src/comments/testing";
import { createTestDb } from "@/src/db/client";
import { resolutions, suggestions } from "@/src/db/schema";
import type { EmailMessage } from "@/src/email/send";
import { addProblem } from "@/src/graph/testing";
import { notificationsFor } from "@/src/notifications/store";
import { pendingNotices, sendNotices } from "./notify";

const NOW = new Date("2026-12-21T09:00:00Z");

async function setup() {
  const db = await createTestDb();
  const problem = await addProblem(db, "war", { title: "Reduce war" });
  await addUser(db, "ilse", { name: "ilse" });
  await addUser(db, "quiet", { name: "Quiet", replyEmails: false });
  await addUser(db, "silas", { name: "Silas" });
  const suggest = async (authorId: string, title: string, moderation: "visible" | "collapsed" = "visible") => {
    const [row] = await db
      .insert(suggestions)
      .values({ problemId: problem.id, kind: "sub_problem", authorId, title, body: "Because.", moderation })
      .returning();
    return row.id;
  };
  const sent: EmailMessage[] = [];
  const send = async (m: EmailMessage) => {
    sent.push(m);
  };
  return { db, problem, suggest, sent, send };
}

describe("resolution emails", () => {
  it("emails the author of a resolved suggestion once, and marks it", async () => {
    const { db, suggest, sent, send } = await setup();
    const id = await suggest("ilse", "Cut arms flows");
    await db.insert(resolutions).values({ suggestionId: id, outcome: "added", reply: "Added it.", links: [{ kind: "problem", slug: "war" }] });
    expect(await pendingNotices(db)).toMatchObject([
      { to: { id: "ilse", email: "ilse@example.com", replyEmails: true }, about: { kind: "suggestion", title: "Cut arms flows" }, page: { title: "Reduce war", href: "/p/war" } },
    ]);
    expect(await sendNotices(db, "https://site.org", send, NOW)).toEqual({ sent: ["ilse@example.com"], skipped: [] });
    expect(sent).toHaveLength(1);
    expect((await db.select().from(resolutions))[0].emailedAt).toEqual(NOW);
    expect(await sendNotices(db, "https://site.org", send, NOW)).toEqual({ sent: [], skipped: [] });
    expect(sent).toHaveLength(1);
  });

  it("skips, and marks, someone who turned reply emails off", async () => {
    const { db, suggest, sent, send } = await setup();
    await db.insert(resolutions).values({ suggestionId: await suggest("quiet", "Hush"), outcome: "not_added", reply: "No." });
    expect(await sendNotices(db, "https://site.org", send, NOW)).toEqual({ sent: [], skipped: ["quiet@example.com"] });
    expect(sent).toEqual([]);
    expect((await db.select().from(resolutions))[0].emailedAt).toEqual(NOW);
  });

  it("still emails the author of a folded-away suggestion", async () => {
    const { db, suggest, send } = await setup();
    await db.insert(resolutions).values({ suggestionId: await suggest("ilse", "Rude", "collapsed"), outcome: "not_added", reply: "No." });
    expect((await sendNotices(db, "https://site.org", send, NOW)).sent).toEqual(["ilse@example.com"]);
  });

  it("emails a comment's author about their comment", async () => {
    const { db, problem, sent, send } = await setup();
    const comment = await addComment(db, "silas", { problemId: problem.id }, { body: "Where would disability access fit?" });
    await db.insert(resolutions).values({ commentId: comment.id, outcome: "added", reply: "Added a page for it." });
    expect(await pendingNotices(db)).toMatchObject([
      { about: { kind: "comment", excerpt: "Where would disability access fit?" }, page: { title: "Reduce war", href: `/p/war/comments/${comment.id}` } },
    ]);
    await sendNotices(db, "https://site.org", send, NOW);
    expect(sent[0].subject).toBe("Your comment on Reduce war");
    expect((await notificationsFor(db, "silas")).items).toMatchObject([
      { title: "The editors replied to your comment on Reduce war", href: `/p/war/comments/${comment.id}` },
    ]);
  });

  it("sends each member one email covering all their replies, and marks them all", async () => {
    const { db, problem, suggest, sent, send } = await setup();
    await db.insert(resolutions).values({ suggestionId: await suggest("ilse", "Cut arms flows"), outcome: "added", reply: "Added it." });
    await db.insert(resolutions).values({ suggestionId: await suggest("ilse", "Cut war money"), outcome: "not_added", reply: "Not this." });
    const comment = await addComment(db, "silas", { problemId: problem.id }, { body: "Access?" });
    await db.insert(resolutions).values({ commentId: comment.id, outcome: "added", reply: "Added." });
    expect(await sendNotices(db, "https://site.org", send, NOW)).toEqual({ sent: ["ilse@example.com", "silas@example.com"], skipped: [] });
    expect(sent.map((m) => m.to)).toEqual(["ilse@example.com", "silas@example.com"]);
    expect(sent[0].subject).toBe("Your 2 suggestions on Reduce war");
    expect(sent[0].text).toContain("Cut arms flows");
    expect(sent[0].text).toContain("Cut war money");
    expect((await db.select().from(resolutions)).map((r) => r.emailedAt)).toEqual([NOW, NOW, NOW]);
  });

  it("notifies each member on the site, once per reply, whether or not they get the email", async () => {
    const { db, suggest, send } = await setup();
    await db.insert(resolutions).values({ suggestionId: await suggest("ilse", "Cut arms flows"), outcome: "added", reply: "Added it." });
    await db.insert(resolutions).values({ suggestionId: await suggest("ilse", "Cut war money"), outcome: "not_added", reply: "Not this." });
    await db.insert(resolutions).values({ suggestionId: await suggest("quiet", "Hush"), outcome: "not_added", reply: "No." });
    await sendNotices(db, "https://site.org", send, NOW);
    await sendNotices(db, "https://site.org", send, NOW);
    expect((await notificationsFor(db, "ilse")).items.map((n) => n.body).sort()).toEqual(["Added. Added it.", "Not added. Not this."]);
    expect((await notificationsFor(db, "quiet")).items).toMatchObject([
      { kind: "resolution", title: "The editors replied to your suggestion on Reduce war", body: "Not added. No.", href: "/p/war", read: false },
    ]);
  });
});
