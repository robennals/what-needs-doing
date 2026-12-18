import { describe, it, expect } from "vitest";
import { createTestDb } from "@/src/db/client";
import { effortEstimates, externalAnalyses, links, organizations, priorityScores, problemOrganizations, problems } from "@/src/db/schema";
import { getGoals, getProblemPage } from "@/src/graph/queries";
import { validateGraph, type SeedGraph } from "@/src/graph/validate";
import { seedGraph } from "@/seed/graph";
import { seedUrls } from "@/seed/helpers";
import { seedDb } from "@/seed/seedDb";

const score = (n: number) => ({ score: n, justification: "j", sources: [] });
const tiny = (): SeedGraph => ({
  problems: [
    { slug: "g", title: "G", summary: "", description: "", isGoal: true },
    { slug: "c", title: "C", summary: "", description: "" },
  ],
  links: [{ parent: "g", child: "c", priority: score(4) }],
  organizations: [{ slug: "o", name: "O", kind: "funder", url: "https://o.example.org", summary: "" }],
  work: [{ problem: "c", organization: "o", note: "n" }],
  efforts: [{ problem: "c", usdPerYear: 1_000_000, year: 2025, justification: "j", sources: [] }],
  analyses: [{ problem: "c", publisher: "P", title: "T", url: "https://t.example.org", note: "n" }],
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

  it("reports organization work on an unknown problem or organization", () => {
    const g = tiny();
    g.work.push({ problem: "missing", organization: "nobody", note: "" });
    expect(validateGraph(g)).toEqual(
      expect.arrayContaining(['work nobody → missing: unknown problem "missing"', 'work nobody → missing: unknown organization "nobody"']),
    );
  });

  it("reports duplicate organizations and duplicate work", () => {
    const g = tiny();
    g.organizations.push({ ...g.organizations[0] });
    g.work.push({ ...g.work[0] });
    expect(validateGraph(g)).toEqual(expect.arrayContaining(['duplicate organization "o"', "duplicate work o → c"]));
  });

  it("reports an effort estimate with no figure, a non-positive figure, or a second estimate for one problem", () => {
    const g = tiny();
    g.efforts.push({ problem: "g", year: 2025, justification: "", sources: [] });
    g.efforts.push({ problem: "c", people: 0, year: 2025, justification: "", sources: [] });
    expect(validateGraph(g)).toEqual(
      expect.arrayContaining([
        "effort for g: needs money or people",
        "effort for c: figures must be positive",
        "effort for c: more than one estimate",
      ]),
    );
  });

  it("reports an analysis of an unknown problem, or the same analysis twice", () => {
    const g = tiny();
    g.analyses.push({ ...g.analyses[0] });
    g.analyses.push({ ...g.analyses[0], problem: "missing" });
    expect(validateGraph(g)).toEqual(
      expect.arrayContaining([
        "duplicate analysis https://t.example.org → c",
        'analysis https://t.example.org → missing: unknown problem "missing"',
      ]),
    );
  });

  it("reports a cycle", () => {
    const g = tiny();
    g.links.push({ parent: "c", child: "g", priority: score(1) });
    expect(validateGraph(g).some((e) => e.startsWith("cycle"))).toBe(true);
  });
});

describe("the seed content", () => {
  it("has the six goals, each with 4–7 sub-problems", () => {
    const goals = seedGraph.problems.filter((p) => p.isGoal).map((p) => p.title).sort();
    expect(goals).toEqual([
      "Improve How We Solve Problems",
      "Improve Human Flourishing",
      "Prevent Human Suffering",
      "Protect the Natural World",
      "Reduce Animal Suffering",
      "Reduce Existential Risk",
    ]);
    for (const goal of seedGraph.problems.filter((p) => p.isGoal)) {
      const n = seedGraph.links.filter((l) => l.parent === goal.slug).length;
      expect(n, goal.slug).toBeGreaterThanOrEqual(4);
      expect(n, goal.slug).toBeLessThanOrEqual(7);
    }
  });

  it("has at least two meta problems, each linked to at least three goals", () => {
    const metas = seedGraph.problems.filter((p) => p.isMeta && !p.isGoal);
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

  it("breaks every second-level problem into 2–7 sub-problems", () => {
    const isGoal = new Set(seedGraph.problems.filter((p) => p.isGoal).map((p) => p.slug));
    const secondLevel = new Set(seedGraph.links.filter((l) => isGoal.has(l.parent)).map((l) => l.child));
    for (const slug of secondLevel) {
      const n = seedGraph.links.filter((l) => l.parent === slug).length;
      expect(n, slug).toBeGreaterThanOrEqual(2);
      expect(n, slug).toBeLessThanOrEqual(7);
    }
  });

  it("lists organizations only on the most specific problems, those with no sub-problems", () => {
    // A broad problem shows the organizations working on its sub-problems instead.
    const hasChildren = new Set(seedGraph.links.map((l) => l.parent));
    for (const w of seedGraph.work) expect(hasChildren.has(w.problem), `${w.organization} on ${w.problem}`).toBe(false);
  });

  it("uses every organization it defines", () => {
    // A problem may have none: an organization is only listed where it does significant work on the problem.
    const used = new Set(seedGraph.work.map((w) => w.organization));
    for (const o of seedGraph.organizations) expect(used.has(o.slug), o.slug).toBe(true);
  });

  it("explains every effort estimate", () => {
    // Sources are optional: an estimate without one is shown as our rough guess.
    for (const e of seedGraph.efforts) expect(e.justification, e.problem).not.toBe("");
  });

  it("uses https for every organization website", () => {
    for (const o of seedGraph.organizations) expect(o.url, o.slug).toMatch(/^https:\/\//);
  });

  it("keeps every magnitude short enough to fit on a card", () => {
    for (const p of seedGraph.problems) if (p.magnitude) expect(p.magnitude.text.length, p.slug).toBeLessThanOrEqual(50);
  });

  it("never repeats a parent's or sibling's magnitude, since side-by-side cards would all say the same thing", () => {
    const text = new Map(seedGraph.problems.map((p) => [p.slug, p.magnitude?.text]));
    for (const parent of new Set(seedGraph.links.map((l) => l.parent))) {
      const kids = seedGraph.links.filter((l) => l.parent === parent).map((l) => l.child);
      const shown = [parent, ...kids].map((slug) => text.get(slug)).filter((t) => t !== undefined);
      expect(new Set(shown).size, `${parent} and its sub-problems`).toBe(shown.length);
    }
  });

  it("does not score problems themselves", () => {
    for (const p of seedGraph.problems) expect(Object.keys(p), p.slug).not.toContain("severity");
  });
});

describe("seedUrls", () => {
  it("lists each source, organization and analysis URL once", () => {
    const g = tiny();
    g.links[0].priority.sources = [{ title: "a", url: "https://a.example.org" }];
    g.efforts[0].sources = [{ title: "a again", url: "https://a.example.org" }];
    expect(seedUrls(g)).toEqual(["https://a.example.org", "https://o.example.org", "https://t.example.org"]);
  });

  it("includes magnitude sources", () => {
    const g = tiny();
    g.problems[1].magnitude = { text: "~1 million a year", source: { title: "m", url: "https://m.example.org" } };
    expect(seedUrls(g)).toContain("https://m.example.org");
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

  it("loads each problem's magnitude onto its cards and page", async () => {
    const db = await createTestDb();
    const g = tiny();
    const magnitude = { text: "~1 million a year", source: { title: "m", url: "https://m.example.org" } };
    g.problems[1].magnitude = magnitude;
    await seedDb(db, g);
    expect((await getProblemPage(db, "c"))?.problem.magnitude).toEqual(magnitude);
    expect((await getProblemPage(db, "g"))?.children[0].magnitude).toEqual(magnitude);
    expect((await getGoals(db))[0].magnitude).toBeNull();
  });

  it("loads outside analyses, updating one in place when its note changes", async () => {
    const db = await createTestDb();
    await seedDb(db, tiny());
    const changed = tiny();
    changed.analyses[0].note = "better note";
    await seedDb(db, changed);
    expect(await db.select().from(externalAnalyses)).toHaveLength(1);
    expect((await getProblemPage(db, "c"))?.analyses).toEqual([
      { title: "T", url: "https://t.example.org", publisher: "P", note: "better note", status: "official" },
    ]);
  });

  it("loads organizations, their work and effort estimates", async () => {
    const db = await createTestDb();
    await seedDb(db, tiny());
    const page = await getProblemPage(db, "c");
    expect(page?.organizations).toEqual([
      { slug: "o", name: "O", kind: "funder", url: "https://o.example.org", summary: "", note: "n", status: "official" },
    ]);
    expect(page?.problem.effort).toEqual({ usdPerYear: 1_000_000, people: null, year: 2025, justification: "j", sources: [] });
  });

  it("records a new effort estimate only when it changed", async () => {
    const db = await createTestDb();
    await seedDb(db, tiny());
    await seedDb(db, tiny());
    expect(await db.select().from(effortEstimates)).toHaveLength(1);
    const changed = tiny();
    changed.efforts[0].people = 30;
    await seedDb(db, changed);
    expect(await db.select().from(effortEstimates)).toHaveLength(2);
    expect((await getProblemPage(db, "c"))?.problem.effort?.people).toBe(30);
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
      Promise.all([problems, links, priorityScores, organizations, problemOrganizations, effortEstimates, externalAnalyses].map(async (t) => (await db.select().from(t)).length));
    const first = await count();
    await seedDb(db, seedGraph);
    expect(await count()).toEqual(first);
  });
});
