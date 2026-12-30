import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { CurrentUser } from "@/src/auth/session";
import { createTestDb } from "@/src/db/client";
import { comments } from "@/src/db/schema";
import { addProblem } from "@/src/graph/testing";
import { deleteCommentFor, editCommentFor, newCommentNoticeFor, postCommentFor, replyNoticeFor, RATE_LIMIT } from "./service";
import { addComment, addUser } from "./testing";

const target = { kind: "problem" as const, slug: "p" };

async function setup() {
  const db = await createTestDb();
  const problem = await addProblem(db, "p", { title: "Problem P" });
  const people: Record<string, CurrentUser> = {};
  for (const id of ["ann", "bob"]) {
    await addUser(db, id, { name: id === "ann" ? "Ann" : "Bob" });
    people[id] = { id, name: id === "ann" ? "Ann" : "Bob", email: `${id}@example.com`, image: null, replyEmails: true, digestEmails: true };
  }
  return { db, problem, ann: people.ann, bob: people.bob };
}

describe("postCommentFor", () => {
  it("asks a signed-out person to sign in and a nameless one to choose a name", async () => {
    const { db, ann } = await setup();
    expect(await postCommentFor(db, null, { target, body: "hi" })).toMatchObject({ ok: false, needs: "sign-in" });
    expect(await postCommentFor(db, { ...ann, name: " " }, { target, body: "hi" })).toMatchObject({ ok: false, needs: "name" });
  });

  it("posts a fine comment as visible", async () => {
    const { db, ann } = await setup();
    const result = await postCommentFor(db, ann, { target, body: "  Good point.  " });
    expect(result).toMatchObject({ ok: true, comment: { body: "Good point.", mine: true, hidden: false } });
  });

  it("refuses empty and over-long comments", async () => {
    const { db, ann } = await setup();
    expect(await postCommentFor(db, ann, { target, body: "   " })).toMatchObject({ ok: false });
    expect(await postCommentFor(db, ann, { target, body: "x".repeat(5001) })).toMatchObject({ ok: false });
  });

  it("stores a mild comment collapsed and tells its author why", async () => {
    const { db, ann } = await setup();
    const result = await postCommentFor(db, ann, { target, body: "rude [[test:mild]]" });
    expect(result).toMatchObject({ ok: true, comment: { hiddenReason: "This is a test of a hidden post." } });
    const [row] = await db.select().from(comments);
    expect(row.moderation).toBe("collapsed");
  });

  it("refuses a severe comment but keeps it for review", async () => {
    const { db, ann } = await setup();
    const result = await postCommentFor(db, ann, { target, body: "awful [[test:severe]]" });
    expect(result).toEqual({ ok: false, error: "This comment wasn't posted: This is a test of a refused post." });
    const [row] = await db.select().from(comments);
    expect(row.moderation).toBe("refused");
  });

  it("refuses a reply to a deleted comment", async () => {
    const { db, ann, bob, problem } = await setup();
    const parent = await addComment(db, ann.id, { problemId: problem.id }, { deletedAt: new Date() });
    expect(await postCommentFor(db, bob, { target, parentId: parent.id, body: "hi" })).toMatchObject({
      ok: false,
      error: "That comment is no longer there to reply to.",
    });
  });

  it("refuses a reply to a comment on another page", async () => {
    const { db, ann, bob } = await setup();
    const other = await addProblem(db, "other");
    const parent = await addComment(db, ann.id, { problemId: other.id });
    expect(await postCommentFor(db, bob, { target, parentId: parent.id, body: "hi" })).toMatchObject({ ok: false });
  });

  it(`stops at ${RATE_LIMIT.count} comments in ${RATE_LIMIT.minutes} minutes`, async () => {
    const { db, ann } = await setup();
    for (let i = 0; i < RATE_LIMIT.count; i++) expect((await postCommentFor(db, ann, { target, body: `c${i}` })).ok).toBe(true);
    expect(await postCommentFor(db, ann, { target, body: "one more" })).toMatchObject({ ok: false });
  });
});

describe("editCommentFor", () => {
  it("updates the text and marks it edited", async () => {
    const { db, ann } = await setup();
    const posted = await postCommentFor(db, ann, { target, body: "first" });
    const id = posted.ok ? posted.comment.id : "";
    const edited = await editCommentFor(db, ann, id, "second");
    expect(edited).toMatchObject({ ok: true, comment: { body: "second" } });
    expect(edited.ok && edited.comment.editedAt).toBeTruthy();
  });

  it("keeps the old text when the edit is severe", async () => {
    const { db, ann } = await setup();
    const posted = await postCommentFor(db, ann, { target, body: "first" });
    const id = posted.ok ? posted.comment.id : "";
    expect(await editCommentFor(db, ann, id, "bad [[test:severe]]")).toMatchObject({ ok: false });
    const [row] = await db.select().from(comments).where(eq(comments.id, id));
    expect([row.body, row.editedAt, row.moderation]).toEqual(["first", null, "visible"]);
  });

  it("collapses a comment edited into something mild", async () => {
    const { db, ann } = await setup();
    const posted = await postCommentFor(db, ann, { target, body: "first" });
    const id = posted.ok ? posted.comment.id : "";
    await editCommentFor(db, ann, id, "meh [[test:mild]]");
    const [row] = await db.select().from(comments).where(eq(comments.id, id));
    expect(row.moderation).toBe("collapsed");
  });

  it("won't edit or delete someone else's comment", async () => {
    const { db, ann, bob, problem } = await setup();
    const theirs = await addComment(db, ann.id, { problemId: problem.id });
    expect(await editCommentFor(db, bob, theirs.id, "mine now")).toMatchObject({ ok: false });
    expect(await deleteCommentFor(db, bob, theirs.id)).toEqual({ ok: false });
    expect(await deleteCommentFor(db, ann, theirs.id)).toEqual({ ok: true });
  });
});

describe("replyNoticeFor", () => {
  it("tells the parent's author about a visible reply, linking to it", async () => {
    const { db, ann, bob, problem } = await setup();
    const parent = await addComment(db, ann.id, { problemId: problem.id }, { body: "Permits matter." });
    const reply = await addComment(db, bob.id, { problemId: problem.id }, { parentId: parent.id, body: "Agreed." });
    expect(await replyNoticeFor(db, reply.id)).toEqual({
      to: { id: "ann", email: "ann@example.com", name: "Ann", replyEmails: true },
      replierName: "Bob",
      pageTitle: "Problem P",
      parentBody: "Permits matter.",
      replyBody: "Agreed.",
      href: `/p/p/comments#c-${reply.id}`,
    });
  });

  it("has nothing for a collapsed reply or a self-reply", async () => {
    const { db, ann, bob, problem } = await setup();
    const parent = await addComment(db, ann.id, { problemId: problem.id });
    const hidden = await addComment(db, bob.id, { problemId: problem.id }, { parentId: parent.id, moderation: "collapsed" });
    const self = await addComment(db, ann.id, { problemId: problem.id }, { parentId: parent.id });
    expect(await replyNoticeFor(db, hidden.id)).toBeNull();
    expect(await replyNoticeFor(db, self.id)).toBeNull();
  });

  it("still tells someone who turned reply emails off, saying they don't want the email", async () => {
    const { db, bob, problem } = await setup();
    await addUser(db, "quiet", { replyEmails: false });
    const quietParent = await addComment(db, "quiet", { problemId: problem.id });
    const reply = await addComment(db, bob.id, { problemId: problem.id }, { parentId: quietParent.id });
    expect((await replyNoticeFor(db, reply.id))?.to).toMatchObject({ id: "quiet", replyEmails: false });
  });

  it("links a deep reply to its continue-thread page", async () => {
    const { db, ann, bob, problem } = await setup();
    let parentId: string | undefined;
    const chain = [];
    for (let i = 0; i < 5; i++) {
      const row = await addComment(db, i % 2 ? bob.id : ann.id, { problemId: problem.id }, { parentId });
      chain.push(row);
      parentId = row.id;
    }
    // chain[4] is at depth 4, so it lives on the thread page rooted at depth 3.
    expect((await replyNoticeFor(db, chain[4].id))?.href).toBe(`/p/p/comments/${chain[3].id}#c-${chain[4].id}`);
  });
});

describe("newCommentNoticeFor", () => {
  it("describes a reply for the editor, with who wrote it and what it answers", async () => {
    const { db, ann, bob, problem } = await setup();
    const parent = await addComment(db, ann.id, { problemId: problem.id }, { body: "Permits matter." });
    const reply = await addComment(db, bob.id, { problemId: problem.id }, { parentId: parent.id, body: "Agreed." });
    expect(await newCommentNoticeFor(db, reply.id)).toEqual({
      authorName: "Bob",
      authorEmail: "bob@example.com",
      pageTitle: "Problem P",
      body: "Agreed.",
      parentBody: "Permits matter.",
      hiddenReason: null,
      href: `/p/p/comments#c-${reply.id}`,
    });
  });

  it("includes hidden comments with the reason, but not refused or deleted ones", async () => {
    const { db, ann, problem } = await setup();
    const hidden = await addComment(db, ann.id, { problemId: problem.id }, { moderation: "collapsed" });
    await db.update(comments).set({ moderationReason: "Rude." }).where(eq(comments.id, hidden.id));
    expect(await newCommentNoticeFor(db, hidden.id)).toMatchObject({ parentBody: null, hiddenReason: "Rude." });
    const refused = await addComment(db, ann.id, { problemId: problem.id }, { moderation: "refused" });
    const deleted = await addComment(db, ann.id, { problemId: problem.id }, { deletedAt: new Date() });
    expect(await newCommentNoticeFor(db, refused.id)).toBeNull();
    expect(await newCommentNoticeFor(db, deleted.id)).toBeNull();
  });
});
