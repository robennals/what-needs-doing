import { describe, it, expect } from "vitest";
import { createTestDb } from "@/src/db/client";
import { comments, effortEstimates, follows, links, organizations, priorityScores, problems, resolutions, suggestions, user } from "@/src/db/schema";

async function addProblem(db: Awaited<ReturnType<typeof createTestDb>>, slug: string) {
  const [row] = await db
    .insert(problems)
    .values({ slug, title: slug, summary: "", description: "", status: "official" })
    .returning();
  return row;
}

describe("schema", () => {
  it("stores problems and links between them", async () => {
    const db = await createTestDb();
    const parent = await addProblem(db, "parent");
    const child = await addProblem(db, "child");
    await db.insert(links).values({ parentId: parent.id, childId: child.id, status: "official" });
    expect(await db.select().from(links)).toHaveLength(1);
  });

  it("rejects a priority score outside 1-5", async () => {
    const db = await createTestDb();
    const [link] = await db
      .insert(links)
      .values({ parentId: (await addProblem(db, "a")).id, childId: (await addProblem(db, "b")).id, status: "official" })
      .returning();
    await expect(
      db.insert(priorityScores).values({ linkId: link.id, score: 6, justification: "", status: "official" }),
    ).rejects.toThrow();
  });

  it("rejects a duplicate link between the same two problems", async () => {
    const db = await createTestDb();
    const a = await addProblem(db, "a");
    const b = await addProblem(db, "b");
    await db.insert(links).values({ parentId: a.id, childId: b.id, status: "official" });
    await expect(
      db.insert(links).values({ parentId: a.id, childId: b.id, status: "official" }),
    ).rejects.toThrow();
  });

  it("rejects an effort estimate with neither money nor people", async () => {
    const db = await createTestDb();
    const p = await addProblem(db, "p");
    const effort = { problemId: p.id, year: 2025, justification: "", status: "official" as const };
    await expect(db.insert(effortEstimates).values(effort)).rejects.toThrow();
    await db.insert(effortEstimates).values({ ...effort, usdPerYear: 2_000_000_000_000 });
    const [row] = await db.select().from(effortEstimates);
    expect(row.usdPerYear).toBe(2_000_000_000_000);
  });
});

describe("comments and follows", () => {
  async function setup() {
    const db = await createTestDb();
    const problem = await addProblem(db, "p");
    const [person] = await db.insert(user).values({ id: "u1", name: "Ann", email: "ann@example.com" }).returning();
    const [org] = await db
      .insert(organizations)
      .values({ slug: "o", name: "O", kind: "nonprofit", url: "https://o.org", summary: "", status: "official" })
      .returning();
    return { db, problem, person, org };
  }

  it("requires exactly one target on a comment", async () => {
    const { db, problem, person, org } = await setup();
    await db.insert(comments).values({ problemId: problem.id, authorId: person.id, body: "hi", moderation: "visible" });
    await expect(
      db.insert(comments).values({ problemId: problem.id, organizationId: org.id, authorId: person.id, body: "x", moderation: "visible" }),
    ).rejects.toThrow();
    await expect(db.insert(comments).values({ authorId: person.id, body: "x", moderation: "visible" })).rejects.toThrow();
  });

  it("allows one follow per person and target", async () => {
    const { db, problem, person } = await setup();
    await db.insert(follows).values({ userId: person.id, problemId: problem.id });
    await expect(db.insert(follows).values({ userId: person.id, problemId: problem.id })).rejects.toThrow();
  });

  it("defaults both email preferences on", async () => {
    const { db } = await setup();
    const [row] = await db.select().from(user);
    expect([row.replyEmails, row.digestEmails, row.digestSentAt]).toEqual([true, true, null]);
  });
});

describe("resolutions", () => {
  it("stores one resolution per suggestion or comment", async () => {
    const db = await createTestDb();
    const problem = await addProblem(db, "p");
    const [person] = await db.insert(user).values({ id: "u1", name: "Ann", email: "ann@example.com" }).returning();
    const [suggestion] = await db
      .insert(suggestions)
      .values({ problemId: problem.id, kind: "sub_problem", authorId: person.id, title: "T", body: "B", moderation: "visible" })
      .returning();
    const [comment] = await db.insert(comments).values({ problemId: problem.id, authorId: person.id, body: "hi", moderation: "visible" }).returning();
    const reply = { outcome: "added" as const, reply: "Added." };
    await db.insert(resolutions).values({ ...reply, suggestionId: suggestion.id });
    await expect(db.insert(resolutions).values({ ...reply, suggestionId: suggestion.id })).rejects.toThrow();
    await expect(db.insert(resolutions).values({ ...reply, suggestionId: suggestion.id, commentId: comment.id })).rejects.toThrow();
    await expect(db.insert(resolutions).values(reply)).rejects.toThrow();
    const [row] = await db.select().from(resolutions);
    expect(row.links).toEqual([]);
  });
});
