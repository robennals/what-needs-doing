import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { addComment, addUser } from "@/src/comments/testing";
import { createTestDb } from "@/src/db/client";
import { problems, resolutions, suggestions } from "@/src/db/schema";
import { addOrganization, addProblem } from "@/src/graph/testing";
import { allResolutions, liveResolutions } from "./queries";

async function setup() {
  const db = await createTestDb();
  const problem = await addProblem(db, "p", { title: "Problem P" });
  await addOrganization(db, "o", problem.id);
  await addUser(db, "ann");
  const [s] = await db
    .insert(suggestions)
    .values({ problemId: problem.id, kind: "sub_problem", authorId: "ann", title: "T", body: "B", moderation: "visible" })
    .returning();
  const comment = await addComment(db, "ann", { problemId: problem.id });
  return { db, problem, suggestionId: s.id, commentId: comment.id };
}

const AT = new Date("2026-12-20T10:00:00Z");

describe("liveResolutions", () => {
  it("shows an unpublished resolution only to the deployment that synced it, and a published one to all", async () => {
    const { db, suggestionId } = await setup();
    await db.insert(resolutions).values({ suggestionId, outcome: "added", reply: "Added.", deploymentId: "d1", resolvedAt: AT });
    expect((await liveResolutions(db, { suggestionIds: [suggestionId] }, "d2")).size).toBe(0);
    expect((await liveResolutions(db, { suggestionIds: [suggestionId] }, null)).size).toBe(0);
    expect((await liveResolutions(db, { suggestionIds: [suggestionId] }, "d1")).get(suggestionId)).toEqual({
      outcome: "added",
      reply: "Added.",
      resolvedAt: AT.toISOString(),
      links: [],
    });
    await db.update(resolutions).set({ publishedAt: AT });
    expect((await liveResolutions(db, { suggestionIds: [suggestionId] }, "d2")).size).toBe(1);
    expect((await liveResolutions(db, { suggestionIds: [suggestionId] }, null)).size).toBe(1);
  });

  it("finds resolutions of comments by comment id", async () => {
    const { db, commentId } = await setup();
    await db.insert(resolutions).values({ commentId, outcome: "not_added", reply: "No.", publishedAt: AT });
    expect((await liveResolutions(db, { commentIds: [commentId] }, null)).get(commentId)).toMatchObject({ outcome: "not_added" });
    expect((await liveResolutions(db, {}, null)).size).toBe(0);
  });

  it("links to pages by their current title, and drops links to pages that are gone", async () => {
    const { db, problem, suggestionId } = await setup();
    await db.insert(resolutions).values({
      suggestionId,
      outcome: "added",
      reply: "Added.",
      publishedAt: AT,
      links: [
        { kind: "problem", slug: "p" },
        { kind: "organization", slug: "o" },
        { kind: "problem", slug: "gone" },
      ],
    });
    await db.update(problems).set({ title: "Renamed P" }).where(eq(problems.id, problem.id));
    expect((await liveResolutions(db, { suggestionIds: [suggestionId] }, null)).get(suggestionId)?.links).toEqual([
      { href: "/p/p", title: "Renamed P" },
      { href: "/o/o", title: "o" },
    ]);
  });
});

describe("allResolutions", () => {
  it("includes unpublished ones, for the command line", async () => {
    const { db, suggestionId } = await setup();
    await db.insert(resolutions).values({ suggestionId, outcome: "added", reply: "Added.", deploymentId: "d1" });
    expect((await allResolutions(db, { suggestionIds: [suggestionId] })).size).toBe(1);
  });
});
