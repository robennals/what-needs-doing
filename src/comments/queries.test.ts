import { describe, expect, it } from "vitest";
import { createTestDb } from "@/src/db/client";
import { resolutions } from "@/src/db/schema";
import { addOrganization, addProblem } from "@/src/graph/testing";
import { getDiscussion, getPreview } from "./queries";
import { resolveTarget } from "./target";
import { addComment, addUser } from "./testing";

describe("comment queries", () => {
  it("loads only this page's comments, with authors", async () => {
    const db = await createTestDb();
    const p = await addProblem(db, "p", { title: "Problem P" });
    const q = await addProblem(db, "q");
    await addUser(db, "ann", { name: "Ann" });
    await addComment(db, "ann", { problemId: p.id }, { body: "on p" });
    await addComment(db, "ann", { problemId: q.id }, { body: "on q" });
    const target = await resolveTarget(db, { kind: "problem", slug: "p" });
    expect(target).toMatchObject({ title: "Problem P", href: "/p/p" });
    const tree = await getDiscussion(db, target!, null);
    expect(tree.map((c) => [c.body, c.author?.name])).toEqual([["on p", "Ann"]]);
  });

  it("shows the editors' reply on a comment once it's live, in the discussion and the preview", async () => {
    const db = await createTestDb();
    const p = await addProblem(db, "p");
    await addUser(db, "ann");
    const comment = await addComment(db, "ann", { problemId: p.id });
    await db.insert(resolutions).values({ commentId: comment.id, outcome: "added", reply: "Added.", deploymentId: "elsewhere" });
    const target = (await resolveTarget(db, { kind: "problem", slug: "p" }))!;
    expect((await getDiscussion(db, target, null))[0].resolution).toBeNull();
    await db.update(resolutions).set({ publishedAt: new Date() });
    expect((await getDiscussion(db, target, null))[0].resolution).toMatchObject({ reply: "Added." });
    expect((await getPreview(db, target, null)).latest[0].resolution).toMatchObject({ reply: "Added." });
  });

  it("previews the newest three shown top-level comments and counts every shown comment", async () => {
    const db = await createTestDb();
    const p = await addProblem(db, "p");
    await addUser(db, "ann");
    const at = (m: number) => new Date(Date.UTC(2026, 0, 1, 0, m));
    const first = await addComment(db, "ann", { problemId: p.id }, { body: "1", createdAt: at(1) });
    await addComment(db, "ann", { problemId: p.id }, { body: "reply", parentId: first.id, createdAt: at(2) });
    await addComment(db, "ann", { problemId: p.id }, { body: "2", createdAt: at(3) });
    await addComment(db, "ann", { problemId: p.id }, { body: "hidden", moderation: "collapsed", createdAt: at(4) });
    await addComment(db, "ann", { problemId: p.id }, { body: "refused", moderation: "refused", createdAt: at(5) });
    await addComment(db, "ann", { problemId: p.id }, { body: "3", createdAt: at(6) });
    await addComment(db, "ann", { problemId: p.id }, { body: "4", createdAt: at(7) });
    const preview = await getPreview(db, { kind: "problem", id: p.id }, "someone-else");
    expect(preview.count).toBe(5);
    expect(preview.latest.map((c) => c.body)).toEqual(["4", "3", "2"]);
  });

  it("resolves organizations as targets", async () => {
    const db = await createTestDb();
    await addOrganization(db, "acme", (await addProblem(db, "p")).id);
    expect(await resolveTarget(db, { kind: "organization", slug: "acme" })).toMatchObject({ title: "acme", href: "/o/acme" });
    expect(await resolveTarget(db, { kind: "organization", slug: "nope" })).toBeNull();
  });
});

describe("parseTargetRef", () => {
  it("accepts only problems and organizations with a slug", async () => {
    const { parseTargetRef } = await import("./target");
    expect(parseTargetRef("problem", "p")).toEqual({ kind: "problem", slug: "p" });
    expect(parseTargetRef("user", "p")).toBeNull();
    expect(parseTargetRef("organization", null)).toBeNull();
  });
});
