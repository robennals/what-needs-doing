import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { addComment, addUser } from "@/src/comments/testing";
import { createTestDb } from "@/src/db/client";
import { resolutions, suggestions } from "@/src/db/schema";
import { addProblem } from "@/src/graph/testing";
import { problemLink, resolution } from "./resolutions";
import { planResolutionSync, syncResolutions } from "./syncResolutions";

async function setup() {
  const db = await createTestDb();
  const problem = await addProblem(db, "p");
  await addUser(db, "ann");
  const [s] = await db
    .insert(suggestions)
    .values({ problemId: problem.id, kind: "sub_problem", authorId: "ann", title: "T", body: "B", moderation: "visible" })
    .returning();
  const comment = await addComment(db, "ann", { problemId: problem.id });
  return { db, suggestionId: s.id, commentId: comment.id };
}

const T1 = new Date("2026-12-20T10:00:00Z");
const T2 = new Date("2026-12-21T10:00:00Z");

describe("syncResolutions", () => {
  it("inserts a new resolution with the deployment that synced it", async () => {
    const { db, suggestionId, commentId } = await setup();
    const list = [
      resolution({ suggestion: suggestionId, outcome: "added", reply: "Added.", links: [problemLink("p")] }),
      resolution({ comment: commentId, outcome: "not_added", reply: "No." }),
    ];
    expect((await planResolutionSync(db, list)).added).toEqual([`resolution for suggestion ${suggestionId}`, `resolution for comment ${commentId}`]);
    await syncResolutions(db, list, "d1", T1);
    const rows = await db.select().from(resolutions);
    expect(rows).toHaveLength(2);
    expect(rows.find((r) => r.suggestionId === suggestionId)).toMatchObject({
      outcome: "added",
      reply: "Added.",
      links: [{ kind: "problem", slug: "p" }],
      deploymentId: "d1",
      resolvedAt: T1,
      publishedAt: null,
      emailedAt: null,
    });
    expect(await planResolutionSync(db, list, "d1")).toEqual({ added: [], changed: [], removed: [], published: [], blocked: [] });
    expect((await planResolutionSync(db, list, "d2")).published).toEqual([`resolution for suggestion ${suggestionId}`, `resolution for comment ${commentId}`]);
  });

  it("refuses an id the database doesn't have, before writing anything", async () => {
    const { db, suggestionId } = await setup();
    const unknown = "00000000-0000-0000-0000-000000000000";
    const list = [
      resolution({ suggestion: suggestionId, outcome: "added", reply: "Added." }),
      resolution({ comment: unknown, outcome: "added", reply: "Added." }),
    ];
    expect((await planResolutionSync(db, list)).blocked).toHaveLength(1);
    await expect(syncResolutions(db, list, "d1", T1)).rejects.toThrow(unknown);
    expect(await db.select().from(resolutions)).toEqual([]);
  });

  it("updates a changed reply in place, keeping when it was resolved and emailed", async () => {
    const { db, suggestionId } = await setup();
    await syncResolutions(db, [resolution({ suggestion: suggestionId, outcome: "added", reply: "Added." })], "d1", T1);
    await db.update(resolutions).set({ emailedAt: T1 });
    const changed = [resolution({ suggestion: suggestionId, outcome: "not_added", reply: "Not after all.", links: [problemLink("p")] })];
    expect((await planResolutionSync(db, changed)).changed).toEqual([`resolution for suggestion ${suggestionId}: outcome, reply, links`]);
    await syncResolutions(db, changed, "d2", T2);
    const [row] = await db.select().from(resolutions);
    expect(row).toMatchObject({ outcome: "not_added", reply: "Not after all.", resolvedAt: T1, emailedAt: T1, deploymentId: "d1" });
  });

  it("deletes a resolution removed from the seed file, reopening the suggestion", async () => {
    const { db, suggestionId } = await setup();
    await syncResolutions(db, [resolution({ suggestion: suggestionId, outcome: "added", reply: "Added." })], "d1", T1);
    expect((await planResolutionSync(db, [])).removed).toEqual([`resolution for suggestion ${suggestionId}`]);
    await syncResolutions(db, [], "d2", T2);
    expect(await db.select().from(resolutions)).toEqual([]);
  });

  it("publishes earlier deployments' resolutions, but not its own", async () => {
    const { db, suggestionId, commentId } = await setup();
    const first = [resolution({ suggestion: suggestionId, outcome: "added", reply: "Added." })];
    await syncResolutions(db, first, "d1", T1);
    await syncResolutions(db, [...first, resolution({ comment: commentId, outcome: "added", reply: "Added." })], "d2", T2);
    const [s] = await db.select().from(resolutions).where(eq(resolutions.suggestionId, suggestionId));
    const [c] = await db.select().from(resolutions).where(eq(resolutions.commentId, commentId));
    expect(s.publishedAt).toEqual(T2);
    expect(c.publishedAt).toBeNull();
  });

  it("run by hand (no deployment), publishes its new resolutions only on the next sync", async () => {
    const { db, suggestionId } = await setup();
    const list = [resolution({ suggestion: suggestionId, outcome: "added", reply: "Added." })];
    await syncResolutions(db, list, null, T1);
    expect((await db.select().from(resolutions))[0].publishedAt).toBeNull();
    await syncResolutions(db, list, null, T2);
    expect((await db.select().from(resolutions))[0].publishedAt).toEqual(T2);
  });
});
