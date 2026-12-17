import { describe, expect, it } from "vitest";
import { getDiscussion } from "@/src/comments/queries";
import { resolveTarget } from "@/src/comments/target";
import { createTestDb } from "@/src/db/client";
import { seedGraph } from "@/seed/graph";
import { seedDb } from "@/seed/seedDb";
import { DEMO_THREADS, type DemoComment } from "./comments";
import { getPageSuggestions } from "@/src/suggestions/service";
import { seedDemo } from "./seedDemo";

function repliesAreNewer(comment: DemoComment): boolean {
  return (comment.replies ?? []).every((r) => r.ago < comment.ago && repliesAreNewer(r));
}

describe("demo comments", () => {
  it("load onto the seed graph", async () => {
    const db = await createTestDb();
    await seedDb(db, seedGraph);
    await seedDemo(db);
    const target = await resolveTarget(db, { kind: "problem", slug: "loneliness" });
    const tree = await getDiscussion(db, target!, null);
    expect(tree.length).toBeGreaterThan(2);
    expect(tree.some((c) => c.deleted)).toBe(true);
    expect((await getPageSuggestions(db, "loneliness")).map((s) => s.kind)).toEqual(["sub_problem", "organization"]);
  });

  it("only reply after the comment they reply to", () => {
    expect(DEMO_THREADS.every((t) => t.comments.every(repliesAreNewer))).toBe(true);
  });
});
