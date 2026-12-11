import { describe, it, expect } from "vitest";
import { createTestDb } from "@/src/db/client";
import { getAllSlugs, getGoals, getProblemPage } from "@/src/graph/queries";
import { addLink, addProblem, addSeverity } from "@/src/graph/testing";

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
    expect(page?.children.map((c) => [c.slug, c.priority, c.linkStatus])).toEqual([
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
    expect(page?.parents.map((p) => [p.slug, p.priority])).toEqual([
      ["a", 5],
      ["b", 3],
    ]);
    expect(page?.problem.isMeta).toBe(true);
  });

  it("uses the newest official severity score", async () => {
    const db = await createTestDb();
    const p = await addProblem(db, "p");
    await addSeverity(db, p.id, 2, new Date("2026-01-01"));
    await addSeverity(db, p.id, 4, new Date("2026-06-01"));
    const page = await getProblemPage(db, "p");
    expect(page?.problem.severity).toBe(4);
    expect(page?.severityJustification).toBe("severity 4");
  });

  it("reports a problem with no severity as null", async () => {
    const db = await createTestDb();
    await addProblem(db, "unrated");
    const page = await getProblemPage(db, "unrated");
    expect(page?.problem.severity).toBeNull();
    expect(page?.severityJustification).toBeNull();
  });

  it("shows children's severity on their cards", async () => {
    const db = await createTestDb();
    const goal = await addProblem(db, "goal", { isGoal: true });
    const child = await addProblem(db, "child");
    await addSeverity(db, child.id, 3);
    await addLink(db, goal.id, child.id, 4);
    const page = await getProblemPage(db, "goal");
    expect(page?.children[0].severity).toBe(3);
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
