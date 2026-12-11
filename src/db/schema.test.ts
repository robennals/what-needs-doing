import { describe, it, expect } from "vitest";
import { createTestDb } from "@/src/db/client";
import { effortEstimates, links, priorityScores, problems } from "@/src/db/schema";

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
