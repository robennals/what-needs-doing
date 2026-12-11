import { describe, it, expect } from "vitest";
import { createTestDb } from "@/src/db/client";
import { getAllSlugs, getGoals, getProblemPage } from "@/src/graph/queries";
import { addLink, addPriority, addProblem } from "@/src/graph/testing";

describe("getGoals", () => {
  it("returns only official goals, alphabetically", async () => {
    const db = await createTestDb();
    await addProblem(db, "zeta", { isGoal: true, title: "Zeta" });
    await addProblem(db, "alpha", { isGoal: true, title: "Alpha" });
    await addProblem(db, "not-a-goal");
    await addProblem(db, "suggested-goal", { isGoal: true, status: "suggested" });
    expect((await getGoals(db)).map((g) => g.slug)).toEqual(["alpha", "zeta"]);
  });
});

describe("getProblemPage", () => {
  it("returns null for an unknown slug", async () => {
    const db = await createTestDb();
    expect(await getProblemPage(db, "nope")).toBeNull();
  });

  it("ranks official children by priority, then suggested ones", async () => {
    const db = await createTestDb();
    const goal = await addProblem(db, "goal", { isGoal: true });
    const low = await addProblem(db, "low");
    const high = await addProblem(db, "high");
    const sugg = await addProblem(db, "sugg", { status: "suggested" });
    const rejected = await addProblem(db, "rejected", { status: "rejected" });
    await addLink(db, goal.id, low.id, 2);
    await addLink(db, goal.id, sugg.id, 5, "suggested");
    await addLink(db, goal.id, high.id, 4);
    await addLink(db, goal.id, rejected.id, 5);
    const page = await getProblemPage(db, "goal");
    expect(page?.children.map((c) => [c.slug, c.priority?.score, c.linkStatus])).toEqual([
      ["high", 4, "official"],
      ["low", 2, "official"],
      ["sugg", 5, "suggested"],
    ]);
  });

  it("lists every parent of a meta problem with that link's own priority", async () => {
    const db = await createTestDb();
    const a = await addProblem(db, "a", { isGoal: true });
    const b = await addProblem(db, "b", { isGoal: true });
    const meta = await addProblem(db, "meta", { isMeta: true });
    await addLink(db, a.id, meta.id, 5);
    await addLink(db, b.id, meta.id, 3);
    const page = await getProblemPage(db, "meta");
    expect(page?.parents.map((p) => [p.slug, p.priority?.score])).toEqual([
      ["a", 5],
      ["b", 3],
    ]);
    expect(page?.problem.isMeta).toBe(true);
  });

  it("uses the newest official priority for a link", async () => {
    const db = await createTestDb();
    const goal = await addProblem(db, "goal", { isGoal: true });
    const child = await addProblem(db, "child");
    const link = await addLink(db, goal.id, child.id, null);
    await addPriority(db, link.id, 2, new Date("2026-01-01"));
    await addPriority(db, link.id, 4, new Date("2026-06-01"));
    const page = await getProblemPage(db, "goal");
    expect(page?.children[0].priority?.score).toBe(4);
  });

  it("carries each priority's explanation and sources", async () => {
    const db = await createTestDb();
    const goal = await addProblem(db, "goal", { isGoal: true });
    const child = await addProblem(db, "child");
    await addLink(db, goal.id, child.id, 3);
    const childPage = await getProblemPage(db, "child");
    expect(childPage?.parents[0].priority).toEqual({
      score: 3,
      justification: "priority 3",
      sources: [{ title: "source 3", url: "https://example.org/3" }],
    });
  });

  it("reports an unrated link's priority as null", async () => {
    const db = await createTestDb();
    const goal = await addProblem(db, "goal", { isGoal: true });
    const child = await addProblem(db, "child");
    await addLink(db, goal.id, child.id, null);
    expect((await getProblemPage(db, "goal"))?.children[0].priority).toBeNull();
  });
});

describe("getAllSlugs", () => {
  it("excludes rejected problems", async () => {
    const db = await createTestDb();
    await addProblem(db, "ok");
    await addProblem(db, "gone", { status: "rejected" });
    expect(await getAllSlugs(db)).toEqual(["ok"]);
  });
});
