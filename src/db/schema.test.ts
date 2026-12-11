import { describe, it, expect } from "vitest";
import { createTestDb } from "@/src/db/client";
import { problems, links, severityScores } from "@/src/db/schema";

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

  it("rejects a severity score outside 1-5", async () => {
    const db = await createTestDb();
    const p = await addProblem(db, "p");
    await expect(
      db.insert(severityScores).values({ problemId: p.id, score: 6, justification: "", status: "official" }),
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
});
