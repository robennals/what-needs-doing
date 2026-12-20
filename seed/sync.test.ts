import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { createTestDb, type Db } from "@/src/db/client";
import { comments, effortEstimates, externalAnalyses, follows, links, organizations, problemOrganizations, problems, resolutions, suggestions, user } from "@/src/db/schema";
import type { SeedGraph } from "@/src/graph/validate";
import { seedGraph } from "./graph";
import { analysis, effort, goal, link, nonprofit, problem, score, works } from "./helpers";
import { seedDb } from "./seedDb";
import { describePlan, isEmptyPlan, planSync, syncContent } from "./sync";
import { resolution } from "./resolutions";
import { runContentSync } from "./syncCli";

const base = (): SeedGraph => ({
  problems: [
    goal("goal-a", "Goal A", "A summary.", "A description."),
    problem("child-b", "Child B", "B summary.", "B description."),
    problem("child-c", "Child C", "C summary.", "C description."),
  ],
  links: [
    link("goal-a", "child-b", score(4, "B helps A.")),
    link("goal-a", "child-c", score(3, "C helps A.")),
  ],
  organizations: [nonprofit("org-x", "Org X", "https://x.example", "Does X.")],
  work: works("child-b", ["org-x", "Works on B."]),
  efforts: [effort("child-b", { usdPerYear: 1e6, year: 2025 }, "Counted B.")],
  analyses: [analysis("child-b", "Pub", "Review of B", "https://b.example/review", "Covers B.")],
});

async function seeded(graph = base()): Promise<Db> {
  const db = await createTestDb();
  await seedDb(db, graph);
  return db;
}

async function problemId(db: Db, slug: string): Promise<string | undefined> {
  const [row] = await db.select({ id: problems.id }).from(problems).where(eq(problems.slug, slug));
  return row?.id;
}

async function commentOn(db: Db, slug: string): Promise<void> {
  await db.insert(user).values({ id: "u1", name: "Someone", email: "someone@example.com" }).onConflictDoNothing();
  await db.insert(comments).values({ problemId: await problemId(db, slug), authorId: "u1", body: "Hi", moderation: "visible" });
}

describe("planSync", () => {
  it("lists everything as added on an empty database", async () => {
    const plan = await planSync(await createTestDb(), base());
    expect(plan.added).toEqual([
      "problem goal-a",
      "problem child-b",
      "problem child-c",
      "organization org-x",
      "link goal-a → child-b",
      "link goal-a → child-c",
      "work org-x on child-b",
      "effort for child-b",
      "analysis https://b.example/review on child-b",
    ]);
    expect(plan.removed).toEqual([]);
  });

  it("finds nothing to do once the database matches the real seed files", async () => {
    const db = await seeded(seedGraph);
    const plan = await planSync(db, seedGraph);
    expect(describePlan(plan)).toBe("Content already matches the seed files.");
  });

  it("names the fields that changed", async () => {
    const graph = base();
    graph.problems[1] = { ...graph.problems[1], title: "Child B, renamed", isGoal: true };
    graph.links[0] = link("goal-a", "child-b", score(5, "B helps A a lot."));
    const plan = await planSync(await seeded(), graph);
    // Becoming a goal gives child-b its own colour.
    expect(plan.changed).toEqual(["problem child-b: title, isGoal, colorKey", "link goal-a → child-b: score"]);
  });

  it("does not write anything", async () => {
    const db = await seeded();
    const graph = base();
    graph.problems[0] = { ...graph.problems[0], title: "Changed" };
    await planSync(db, graph);
    const [row] = await db.select().from(problems).where(eq(problems.slug, "goal-a"));
    expect(row.title).toBe("Goal A");
  });
});

describe("syncContent", () => {
  it("stores each problem's colour, and recolours a problem when a higher-starred parent arrives", async () => {
    const db = await createTestDb();
    await syncContent(db, base());
    const colors = async () =>
      Object.fromEntries((await db.select({ slug: problems.slug, colorKey: problems.colorKey }).from(problems)).map((r) => [r.slug, r.colorKey]));
    expect(await colors()).toEqual({ "goal-a": "goal-a", "child-b": "goal-a", "child-c": "goal-a" });

    const graph = base();
    graph.problems.push(goal("goal-z", "Goal Z", "Z summary.", "Z description."));
    graph.links.push(link("goal-z", "child-c", score(5, "C helps Z most.")));
    expect((await planSync(db, graph)).changed).toEqual(["problem child-c: colorKey"]);
    await syncContent(db, graph);
    expect(await colors()).toEqual({ "goal-a": "goal-a", "child-b": "goal-a", "child-c": "goal-z", "goal-z": "goal-z" });
  });

  it("adds, updates and then has nothing left to do", async () => {
    const db = await createTestDb();
    await syncContent(db, base());
    const graph = base();
    graph.problems[0] = { ...graph.problems[0], title: "Goal A, retitled" };
    await syncContent(db, graph);
    const [row] = await db.select().from(problems).where(eq(problems.slug, "goal-a"));
    expect(row.title).toBe("Goal A, retitled");
    expect(isEmptyPlan(await planSync(db, graph))).toBe(true);
  });

  it("removes links, work, efforts and problems the seed files dropped", async () => {
    const db = await seeded();
    const graph = base();
    graph.problems = graph.problems.filter((p) => p.slug !== "child-c");
    graph.links = graph.links.filter((l) => l.child !== "child-c");
    graph.work = [];
    graph.efforts = [];
    const plan = await syncContent(db, graph);
    expect(plan.removed).toEqual(["problem child-c", "link goal-a → child-c", "work org-x on child-b", "effort for child-b"]);
    expect(await problemId(db, "child-c")).toBeUndefined();
    expect(await db.select().from(links)).toHaveLength(1);
    expect(await db.select().from(problemOrganizations)).toHaveLength(0);
    expect(await db.select().from(effortEstimates)).toHaveLength(0);
    expect(isEmptyPlan(await planSync(db, graph))).toBe(true);
  });

  it("updates analysis elsewhere in place and removes what the seed files dropped", async () => {
    const db = await seeded();
    const graph = base();
    graph.analyses = [{ ...graph.analyses[0], note: "Covers B well." }];
    expect((await syncContent(db, graph)).changed).toEqual(["analysis https://b.example/review on child-b: note"]);
    expect((await db.select().from(externalAnalyses)).map((a) => a.note)).toEqual(["Covers B well."]);
    graph.analyses = [];
    expect((await syncContent(db, graph)).removed).toEqual(["analysis https://b.example/review on child-b"]);
    expect(await db.select().from(externalAnalyses)).toHaveLength(0);
  });

  it("refuses, before writing anything, to delete a problem people commented on", async () => {
    const db = await seeded();
    await commentOn(db, "child-c");
    const graph = base();
    graph.problems = graph.problems.filter((p) => p.slug !== "child-c");
    graph.links = graph.links.filter((l) => l.child !== "child-c");
    graph.problems[0] = { ...graph.problems[0], title: "Should not be written" };
    await expect(syncContent(db, graph)).rejects.toThrow(/child-c is gone from the seed files but has 1 comment/);
    expect(await problemId(db, "child-c")).toBeDefined();
    const [row] = await db.select().from(problems).where(eq(problems.slug, "goal-a"));
    expect(row.title).toBe("Goal A");
  });

  it("refuses to delete a problem with members' suggestions on it", async () => {
    const db = await seeded();
    await db.insert(user).values({ id: "u1", name: "Someone", email: "someone@example.com" });
    const childC = await problemId(db, "child-c");
    if (!childC) throw new Error("child-c should be seeded");
    await db
      .insert(suggestions)
      .values({ problemId: childC, kind: "sub_problem", authorId: "u1", title: "T", body: "B", moderation: "visible" });
    const graph = base();
    graph.problems = graph.problems.filter((p) => p.slug !== "child-c");
    graph.links = graph.links.filter((l) => l.child !== "child-c");
    await expect(syncContent(db, graph)).rejects.toThrow(/child-c is gone from the seed files but has 1 comment\(s\), follow\(s\) or suggestion\(s\)/);
  });

  it("counts follows as well as comments", async () => {
    const db = await seeded();
    await db.insert(user).values({ id: "u1", name: "Someone", email: "someone@example.com" });
    await db.insert(follows).values({ userId: "u1", problemId: await problemId(db, "child-c") });
    const graph = base();
    graph.problems = graph.problems.filter((p) => p.slug !== "child-c");
    graph.links = graph.links.filter((l) => l.child !== "child-c");
    expect((await planSync(db, graph)).blocked).toHaveLength(1);
  });

  it("renames a problem in place, so its comments stay with it", async () => {
    const db = await seeded();
    await commentOn(db, "child-c");
    const before = await problemId(db, "child-c");
    const graph = base();
    graph.problems[2] = { ...graph.problems[2], slug: "child-c-new" };
    graph.links[1] = { ...graph.links[1], child: "child-c-new" };
    const plan = await syncContent(db, graph, { problems: { "child-c": "child-c-new" } });
    expect(plan.renamed).toEqual(["problem child-c → child-c-new"]);
    expect(plan.removed).toEqual([]);
    expect(await problemId(db, "child-c-new")).toBe(before);
    const [comment] = await db.select().from(comments);
    expect(comment.problemId).toBe(before);
    expect(isEmptyPlan(await planSync(db, graph, { problems: { "child-c": "child-c-new" } }))).toBe(true);
  });

  it("refuses a rename to a slug the seed files don't have", async () => {
    const plan = await planSync(await seeded(), base(), { problems: { "child-c": "nowhere" } });
    expect(plan.blocked).toEqual([`problem rename child-c → nowhere: the seed files have no problem "nowhere"`]);
  });

  it("leaves suggested (non-official) content alone", async () => {
    const db = await seeded();
    await db.insert(problems).values({ slug: "suggested", title: "S", summary: "S", description: "S", status: "suggested" });
    const plan = await syncContent(db, base());
    expect(plan.removed).toEqual([]);
    expect(await problemId(db, "suggested")).toBeDefined();
  });
});

describe("organizations", () => {
  it("removes one the seed files dropped, unless people commented on it", async () => {
    const graph = base();
    graph.organizations = [];
    graph.work = [];
    const db = await seeded();
    expect((await syncContent(db, graph)).removed).toContain("organization org-x");
    expect(await db.select().from(organizations)).toHaveLength(0);

    const commented = await seeded();
    const [org] = await commented.select().from(organizations);
    await commented.insert(user).values({ id: "u1", name: "Someone", email: "someone@example.com" });
    await commented.insert(comments).values({ organizationId: org.id, authorId: "u1", body: "Hi", moderation: "visible" });
    expect((await planSync(commented, graph)).blocked).toEqual([
      expect.stringMatching(/^organization org-x is gone from the seed files but has 1 comment/),
    ]);
  });

  it("renames one in place", async () => {
    const db = await seeded();
    const graph = base();
    graph.organizations[0] = { ...graph.organizations[0], slug: "org-y", kind: "funder" };
    graph.work[0] = { ...graph.work[0], organization: "org-y" };
    const plan = await syncContent(db, graph, { organizations: { "org-x": "org-y" } });
    expect(plan.renamed).toEqual(["organization org-x → org-y"]);
    expect(plan.changed).toEqual(["organization org-y: kind"]);
    expect((await db.select().from(organizations)).map((o) => o.slug)).toEqual(["org-y"]);
  });
});

describe("runContentSync", () => {
  const changed = () => {
    const graph = base();
    graph.problems[0] = { ...graph.problems[0], title: "New title" };
    return graph;
  };

  it("prints the plan and changes nothing without apply", async () => {
    const db = await seeded();
    const lines: string[] = [];
    await runContentSync(db, false, (l) => lines.push(l), changed(), {}, { resolutions: [] });
    expect(lines).toEqual(["Change (1):\n  problem goal-a: title", "\nNothing changed. Re-run with --yes to apply."]);
    expect(isEmptyPlan(await planSync(db, base()))).toBe(true);
  });

  it("applies the plan with apply", async () => {
    const db = await seeded();
    const lines: string[] = [];
    await runContentSync(db, true, (l) => lines.push(l), changed(), {}, { resolutions: [] });
    expect(lines.at(-1)).toBe("\nApplied.");
    expect(isEmptyPlan(await planSync(db, changed()))).toBe(true);
  });

  it("fails, listing why, when the sync refuses", async () => {
    const lines: string[] = [];
    const run = runContentSync(await seeded(), true, (l) => lines.push(l), base(), { problems: { "child-c": "nowhere" } }, { resolutions: [] });
    await expect(run).rejects.toThrow("Content sync refused");
    expect(lines[0]).toMatch(/^Refused \(1\):\n  problem rename child-c → nowhere/);
  });

  it("prints and applies resolutions with the content, under the deployment's id", async () => {
    const db = await seeded();
    await db.insert(user).values({ id: "u1", name: "Someone", email: "someone@example.com" });
    const [s] = await db
      .insert(suggestions)
      .values({ problemId: (await problemId(db, "child-b"))!, kind: "sub_problem", authorId: "u1", title: "T", body: "B", moderation: "visible" })
      .returning();
    const lines: string[] = [];
    const list = [resolution({ suggestion: s.id, outcome: "added", reply: "Added." })];
    await runContentSync(db, true, (l) => lines.push(l), base(), {}, { resolutions: list, deploymentId: "d1" });
    expect(lines[0]).toBe(`Add (1):\n  resolution for suggestion ${s.id}`);
    expect(await db.select().from(resolutions)).toMatchObject([{ suggestionId: s.id, deploymentId: "d1" }]);
  });

  it("refuses the whole sync when a resolution names an unknown id", async () => {
    const db = await seeded();
    const lines: string[] = [];
    const list = [resolution({ comment: "00000000-0000-0000-0000-000000000000", outcome: "added", reply: "Added." })];
    await expect(runContentSync(db, true, (l) => lines.push(l), changed(), {}, { resolutions: list })).rejects.toThrow("Content sync refused");
    expect(lines[0]).toMatch(/^Refused \(1\):\n  resolution for comment 0{8}/);
    expect(isEmptyPlan(await planSync(db, base()))).toBe(true);
  });

  it("publishes the last deploy's replies even when nothing else changed", async () => {
    const db = await seeded();
    await db.insert(user).values({ id: "u1", name: "Someone", email: "someone@example.com" });
    const [s] = await db
      .insert(suggestions)
      .values({ problemId: (await problemId(db, "child-b"))!, kind: "sub_problem", authorId: "u1", title: "T", body: "B", moderation: "visible" })
      .returning();
    const list = [resolution({ suggestion: s.id, outcome: "added", reply: "Added." })];
    await runContentSync(db, true, () => {}, base(), {}, { resolutions: list, deploymentId: "d1" });
    const lines: string[] = [];
    await runContentSync(db, true, (l) => lines.push(l), base(), {}, { resolutions: list, deploymentId: "d2" });
    expect(lines[0]).toBe(`Publish (1):\n  resolution for suggestion ${s.id}`);
    expect((await db.select().from(resolutions))[0].publishedAt).not.toBeNull();
  });
});
