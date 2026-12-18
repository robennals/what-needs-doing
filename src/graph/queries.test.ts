import { describe, it, expect } from "vitest";
import { createTestDb } from "@/src/db/client";
import { problemOrganizations } from "@/src/db/schema";
import { getAllOrganizationSlugs, getAllSlugs, getGoals, getOrganizationPage, getProblemPage, getSearchIndex, getUnderServed } from "@/src/graph/queries";
import { addAnalysis, addEffort, addLink, addOrganization, addPriority, addProblem } from "@/src/graph/testing";

describe("getGoals", () => {
  it("returns only official goals, alphabetically", async () => {
    const db = await createTestDb();
    await addProblem(db, "zeta", { isGoal: true, title: "Zeta" });
    await addProblem(db, "alpha", { isGoal: true, title: "Alpha" });
    await addProblem(db, "not-a-goal");
    await addProblem(db, "suggested-goal", { isGoal: true, status: "suggested" });
    expect((await getGoals(db)).map((g) => g.slug)).toEqual(["alpha", "zeta"]);
  });

  it("puts the meta goal last, in the meta colour", async () => {
    const db = await createTestDb();
    await addProblem(db, "aaa-meta", { isGoal: true, isMeta: true, title: "Aaa meta" });
    await addProblem(db, "zeta", { isGoal: true, title: "Zeta" });
    expect((await getGoals(db)).map((g) => [g.slug, g.colorKey])).toEqual([["zeta", "zeta"], ["aaa-meta", "meta"]]);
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

describe("colours", () => {
  it("colours a deep problem by the goal its highest-starred parent serves", async () => {
    const db = await createTestDb();
    const a = await addProblem(db, "a", { isGoal: true });
    const b = await addProblem(db, "b", { isGoal: true });
    const mid = await addProblem(db, "mid");
    const leaf = await addProblem(db, "leaf");
    await addLink(db, a.id, mid.id, 3);
    await addLink(db, b.id, mid.id, 5);
    await addLink(db, mid.id, leaf.id, 4);
    const page = await getProblemPage(db, "leaf");
    expect(page?.problem.colorKey).toBe("b");
    expect(page?.parents.map((p) => p.colorKey)).toEqual(["b"]);
    expect((await getGoals(db)).map((g) => g.colorKey)).toEqual(["a", "b"]);
  });

  it("colours meta problems, and problems that mainly serve one, as meta", async () => {
    const db = await createTestDb();
    const goal = await addProblem(db, "goal", { isGoal: true });
    const meta = await addProblem(db, "meta", { isMeta: true });
    const leaf = await addProblem(db, "leaf");
    await addLink(db, goal.id, meta.id, 5);
    await addLink(db, meta.id, leaf.id, 4);
    expect((await getProblemPage(db, "leaf"))?.problem.colorKey).toBe("meta");
    expect((await getProblemPage(db, "goal"))?.children[0].colorKey).toBe("meta");
  });

  it("has no colour for a problem with no official parent", async () => {
    const db = await createTestDb();
    const goal = await addProblem(db, "goal", { isGoal: true });
    const orphan = await addProblem(db, "orphan");
    await addLink(db, goal.id, orphan.id, 5, "suggested");
    expect((await getProblemPage(db, "orphan"))?.problem.colorKey).toBeNull();
  });
});

describe("effort and organizations", () => {
  it("carries each problem's newest official effort estimate", async () => {
    const db = await createTestDb();
    const goal = await addProblem(db, "goal", { isGoal: true });
    const child = await addProblem(db, "child");
    await addLink(db, goal.id, child.id, 3);
    await addEffort(db, child.id, { usdPerYear: 1e6 }, new Date("2026-01-01"));
    await addEffort(db, child.id, { usdPerYear: 5e6, people: 40 }, new Date("2026-06-01"));
    const page = await getProblemPage(db, "child");
    expect(page?.problem.effort).toEqual({ usdPerYear: 5e6, people: 40, year: 2025, justification: "effort", sources: [] });
    expect((await getProblemPage(db, "goal"))?.children[0].effort?.usdPerYear).toBe(5e6);
    expect((await getProblemPage(db, "goal"))?.problem.effort).toBeNull();
  });

  it("lists the organizations working on a problem, official first, skipping rejected ones", async () => {
    const db = await createTestDb();
    const p = await addProblem(db, "p");
    await addOrganization(db, "zed", p.id);
    await addOrganization(db, "maybe", p.id, "suggested");
    await addOrganization(db, "acme", p.id);
    await addOrganization(db, "spam", p.id, "rejected");
    const page = await getProblemPage(db, "p");
    expect(page?.organizations.map((o) => [o.slug, o.status])).toEqual([
      ["acme", "official"],
      ["zed", "official"],
      ["maybe", "suggested"],
    ]);
    expect(page?.organizations[0]).toMatchObject({ name: "acme", url: "https://acme.example.org", note: "acme works here" });
  });
});

describe("sub-problem organizations", () => {
  it("groups the organizations working on each sub-problem, in the sub-problems' order", async () => {
    const db = await createTestDb();
    const broad = await addProblem(db, "broad");
    const low = await addProblem(db, "low");
    const high = await addProblem(db, "high");
    const none = await addProblem(db, "none");
    await addLink(db, broad.id, low.id, 2);
    await addLink(db, broad.id, high.id, 5);
    await addLink(db, broad.id, none.id, 4);
    await addOrganization(db, "low-org", low.id);
    await addOrganization(db, "high-org", high.id);
    const page = await getProblemPage(db, "broad");
    expect(page?.organizations).toEqual([]);
    expect(page?.subProblemOrganizations.map((g) => [g.problem.slug, g.organizations.map((o) => o.slug)])).toEqual([
      ["high", ["high-org"]],
      ["low", ["low-org"]],
    ]);
    expect(page?.hasDeeperOrganizations).toBe(false);
  });

  it("says whether organizations work further down than the sub-problems", async () => {
    const db = await createTestDb();
    const broad = await addProblem(db, "broad");
    const mid = await addProblem(db, "mid");
    const deep = await addProblem(db, "deep");
    await addLink(db, broad.id, mid.id, 3);
    await addLink(db, mid.id, deep.id, 3);
    await addOrganization(db, "deep-org", deep.id);
    const page = await getProblemPage(db, "broad");
    expect(page?.organizations).toEqual([]);
    expect(page?.subProblemOrganizations).toEqual([]);
    expect(page?.hasDeeperOrganizations).toBe(true);
    expect((await getProblemPage(db, "deep"))?.hasDeeperOrganizations).toBe(false);
  });
});

describe("outside analyses", () => {
  it("lists a problem's outside analyses, official first, skipping rejected ones", async () => {
    const db = await createTestDb();
    const p = await addProblem(db, "p");
    await addAnalysis(db, p.id, "zed");
    await addAnalysis(db, p.id, "maybe", "suggested");
    await addAnalysis(db, p.id, "acme");
    await addAnalysis(db, p.id, "spam", "rejected");
    const page = await getProblemPage(db, "p");
    expect(page?.analyses.map((a) => [a.title, a.status])).toEqual([
      ["acme", "official"],
      ["zed", "official"],
      ["maybe", "suggested"],
    ]);
    expect(page?.analyses[0]).toEqual({
      title: "acme",
      url: "https://example.org/acme",
      publisher: "acme",
      note: "acme note",
      status: "official",
    });
  });

  it("shows an analysis only on the problem it's attached to, not on its sub-problems", async () => {
    const db = await createTestDb();
    const broad = await addProblem(db, "broad");
    const narrow = await addProblem(db, "narrow");
    await addLink(db, broad.id, narrow.id, 3);
    await addAnalysis(db, broad.id, "review");
    expect((await getProblemPage(db, "broad"))?.analyses.map((a) => a.title)).toEqual(["review"]);
    expect((await getProblemPage(db, "narrow"))?.analyses).toEqual([]);
  });
});

describe("getOrganizationPage", () => {
  it("lists the problems an organization works on, with its note and each problem's colour", async () => {
    const db = await createTestDb();
    const goal = await addProblem(db, "goal", { isGoal: true, title: "Goal" });
    const b = await addProblem(db, "b", { title: "Beta" });
    const a = await addProblem(db, "a", { title: "Alpha" });
    await addLink(db, goal.id, a.id, 3);
    await addLink(db, goal.id, b.id, 3);
    const org = await addOrganization(db, "acme", b.id);
    await db.insert(problemOrganizations).values({ problemId: a.id, organizationId: org.id, note: "alpha work", status: "official" });
    const page = await getOrganizationPage(db, "acme");
    expect(page?.organization).toEqual({ slug: "acme", name: "acme", kind: "nonprofit", url: "https://acme.example.org", summary: "acme summary", status: "official" });
    expect(page?.problems.map((p) => [p.slug, p.note, p.colorKey])).toEqual([
      ["a", "alpha work", "goal"],
      ["b", "acme works here", "goal"],
    ]);
  });

  it("returns null for an unknown or rejected organization, and leaves rejected ones out of the slugs", async () => {
    const db = await createTestDb();
    const p = await addProblem(db, "p");
    await addOrganization(db, "ok", p.id);
    await addOrganization(db, "spam", p.id, "rejected");
    expect(await getOrganizationPage(db, "nope")).toBeNull();
    expect(await getOrganizationPage(db, "spam")).toBeNull();
    expect(await getAllOrganizationSlugs(db)).toEqual(["ok"]);
  });
});

describe("under-served", () => {
  async function graphWithGap() {
    const db = await createTestDb();
    const goal = await addProblem(db, "goal", { isGoal: true, title: "Goal" });
    const big = await addProblem(db, "big", { title: "Big" });
    const small = await addProblem(db, "small", { title: "Small" });
    await addLink(db, goal.id, big.id, 2);
    await addLink(db, goal.id, small.id, 5);
    await addEffort(db, big.id, { usdPerYear: 1e9 });
    await addEffort(db, small.id, { usdPerYear: 1e7 });
    return { db, goal, small };
  }

  const gap = { comparedWith: { slug: "big", title: "Big" }, measure: "money", ratio: 100 };

  it("marks the child on the parent's page and the parent on the child's page", async () => {
    const { db } = await graphWithGap();
    const goalPage = await getProblemPage(db, "goal");
    expect(goalPage?.children.map((c) => [c.slug, c.underServed])).toEqual([
      ["small", gap],
      ["big", null],
    ]);
    expect((await getProblemPage(db, "small"))?.parents[0].underServed).toEqual(gap);
  });

  it("ignores suggested siblings", async () => {
    const { db, goal } = await graphWithGap();
    const rich = await addProblem(db, "rich");
    await addLink(db, goal.id, rich.id, 1, "suggested");
    await addEffort(db, rich.id, { usdPerYear: 1e12 });
    expect((await getProblemPage(db, "small"))?.parents[0].underServed?.comparedWith.slug).toBe("big");
  });

  it("lists every under-served pair, starkest first", async () => {
    const { db, small } = await graphWithGap();
    const tiny = await addProblem(db, "tiny", { title: "Tiny" });
    const rich = await addProblem(db, "rich", { title: "Rich" });
    await addLink(db, small.id, tiny.id, 4);
    await addLink(db, small.id, rich.id, 1);
    await addEffort(db, tiny.id, { usdPerYear: 1e3 });
    await addEffort(db, rich.id, { usdPerYear: 1e7 });
    expect((await getUnderServed(db)).map(({ parent, child }) => [parent.slug, child.slug, child.underServed?.ratio])).toEqual([
      ["small", "tiny", 10_000],
      ["goal", "small", 100],
    ]);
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

describe("getSearchIndex", () => {
  it("lists problems with their colour and organizations, leaving rejected ones out", async () => {
    const db = await createTestDb();
    const goal = await addProblem(db, "goal", { isGoal: true, title: "Goal" });
    const child = await addProblem(db, "child", { title: "Child" });
    await addProblem(db, "spam", { status: "rejected" });
    await addLink(db, goal.id, child.id, 3);
    await addOrganization(db, "acme", child.id);
    await addOrganization(db, "bogus", child.id, "rejected");
    const index = await getSearchIndex(db);
    expect(index.map((e) => [e.kind, e.slug, e.title, e.href, e.colorKey]).sort()).toEqual([
      ["organization", "acme", "acme", "/o/acme", null],
      ["problem", "child", "Child", "/p/child", "goal"],
      ["problem", "goal", "Goal", "/p/goal", "goal"],
    ]);
  });
});
