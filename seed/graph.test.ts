import { describe, it, expect } from "vitest";
import { createTestDb } from "@/src/db/client";
import { links, priorityScores, problems } from "@/src/db/schema";
import { getGoals, getProblemPage } from "@/src/graph/queries";
import { validateGraph, type SeedGraph } from "@/src/graph/validate";
import { seedGraph } from "@/seed/graph";
import { seedDb } from "@/seed/seedDb";

const score = (n: number) => ({ score: n, justification: "j", sources: [] });
const tiny = (): SeedGraph => ({
  problems: [
    { slug: "g", title: "G", summary: "", description: "", isGoal: true },
    { slug: "c", title: "C", summary: "", description: "" },
  ],
  links: [{ parent: "g", child: "c", priority: score(4) }],
});

describe("validateGraph", () => {
  it("accepts the real seed graph", () => {
    expect(validateGraph(seedGraph)).toEqual([]);
  });

  it("reports a link to an unknown slug", () => {
    const g = tiny();
    g.links.push({ parent: "g", child: "missing", priority: score(2) });
    expect(validateGraph(g)).toContain('link g → missing: unknown problem "missing"');
  });

  it("reports duplicate slugs", () => {
    const g = tiny();
    g.problems.push({ slug: "c", title: "C again", summary: "", description: "" });
    expect(validateGraph(g)).toContain('duplicate slug "c"');
  });

  it("reports scores outside 1-5 or not whole", () => {
    const g = tiny();
    g.links[0].priority = score(6);
    expect(validateGraph(g)).toContain("link g → c: priority 6 is not a whole number 1–5");
    g.links[0].priority = score(2.5);
    expect(validateGraph(g)).toContain("link g → c: priority 2.5 is not a whole number 1–5");
  });

  it("reports a cycle", () => {
    const g = tiny();
    g.links.push({ parent: "c", child: "g", priority: score(1) });
    expect(validateGraph(g).some((e) => e.startsWith("cycle"))).toBe(true);
  });
});

describe("the seed content", () => {
  it("has the eight goals from the design, each with 4–7 sub-problems", () => {
    const goals = seedGraph.problems.filter((p) => p.isGoal).map((p) => p.title).sort();
    expect(goals).toEqual([
      "Advance Knowledge",
      "Expand Opportunity",
      "Improve Human Flourishing",
      "Prevent Human Suffering",
      "Protect the Natural World",
      "Reduce Animal Suffering",
      "Reduce Existential Risk",
      "Strengthen Institutions & Governance",
    ]);
    for (const goal of seedGraph.problems.filter((p) => p.isGoal)) {
      const n = seedGraph.links.filter((l) => l.parent === goal.slug).length;
      expect(n, goal.slug).toBeGreaterThanOrEqual(4);
      expect(n, goal.slug).toBeLessThanOrEqual(7);
    }
  });

  it("has at least two meta problems, each linked to at least three goals", () => {
    const metas = seedGraph.problems.filter((p) => p.isMeta);
    expect(metas.length).toBeGreaterThanOrEqual(2);
    for (const m of metas) expect(seedGraph.links.filter((l) => l.child === m.slug).length, m.slug).toBeGreaterThanOrEqual(3);
  });

  it("defines all five levels whenever a problem has its own priority key", () => {
    for (const p of seedGraph.problems.filter((p) => p.priorityKey)) {
      expect(Object.keys(p.priorityKey ?? {}).sort(), p.slug).toEqual(["1", "2", "3", "4", "5"]);
    }
  });

  it("explains every priority and backs it with a source", () => {
    for (const l of seedGraph.links) {
      expect(l.priority.justification, `${l.parent} → ${l.child}`).not.toBe("");
      expect(l.priority.sources.length, `${l.parent} → ${l.child}`).toBeGreaterThan(0);
    }
  });

  it("does not score problems themselves", () => {
    for (const p of seedGraph.problems) expect(Object.keys(p), p.slug).not.toContain("severity");
  });
});

describe("seedDb", () => {
  it("loads the graph so the queries can read it", async () => {
    const db = await createTestDb();
    await seedDb(db, tiny());
    expect((await getGoals(db)).map((g) => g.slug)).toEqual(["g"]);
    const page = await getProblemPage(db, "g");
    expect(page?.children.map((c) => [c.slug, c.priority?.score])).toEqual([["c", 4]]);
  });

  it("records a new score when only its sources changed", async () => {
    const db = await createTestDb();
    await seedDb(db, tiny());
    const changed = tiny();
    changed.links[0].priority = { ...score(4), sources: [{ title: "Fixed source", url: "https://example.org" }] };
    await seedDb(db, changed);
    expect((await db.select().from(priorityScores)).length).toBe(2);
  });

  it("is idempotent", async () => {
    const db = await createTestDb();
    await seedDb(db, seedGraph);
    const count = async () =>
      Promise.all([problems, links, priorityScores].map(async (t) => (await db.select().from(t)).length));
    const first = await count();
    await seedDb(db, seedGraph);
    expect(await count()).toEqual(first);
  });
});
