import { and, count, desc, eq, inArray, isNotNull } from "drizzle-orm";
import type { Db } from "@/src/db/client";
import {
  comments,
  effortEstimates,
  externalAnalyses,
  follows,
  links,
  organizations,
  priorityScores,
  problemOrganizations,
  problems,
  suggestions,
} from "@/src/db/schema";
import { colorKeys } from "@/src/graph/colors";
import { validateGraph, type SeedGraph } from "@/src/graph/validate";
import { organizationFields, problemFields, sameEffort, sameScore, seedDb, type EffortRow } from "./seedDb";

/** Slugs changed in the seed files, old → new, so the sync renames the existing row (keeping its comments). */
export type Renames = { problems?: Record<string, string>; organizations?: Record<string, string> };

/** What a sync would do, as readable lines, plus the rows it would delete. */
export type SyncPlan = {
  renamed: string[];
  added: string[];
  changed: string[];
  removed: string[];
  /** Changes the sync refuses to make. Any of these stops it before it writes anything. */
  blocked: string[];
  deletions: { problems: string[]; organizations: string[]; links: string[]; work: string[]; effortProblems: string[]; analyses: string[] };
};

export const isEmptyPlan = (plan: SyncPlan) =>
  [plan.renamed, plan.added, plan.changed, plan.removed, plan.blocked].every((lines) => lines.length === 0);

/** Equal as JSON, ignoring key order (Postgres reorders jsonb keys). */
function sameJson(a: unknown, b: unknown): boolean {
  const sorted = (v: unknown): unknown =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([x], [y]) => x.localeCompare(y)).map(([k, x]) => [k, sorted(x)]))
      : Array.isArray(v)
        ? v.map(sorted)
        : v;
  return JSON.stringify(sorted(a ?? null)) === JSON.stringify(sorted(b ?? null));
}

/** The fields of `want` that differ from `have`, by name. */
function differences(have: Record<string, unknown>, want: Record<string, unknown>): string[] {
  return Object.keys(want).filter((k) => !sameJson(have[k], want[k]));
}

/** Map each row's slug to the slug it will have once the renames are applied. */
function applyRenames<T extends { slug: string }>(
  kind: string,
  rows: T[],
  renames: Record<string, string>,
  seedSlugs: Set<string>,
  plan: SyncPlan,
): Map<string, T> {
  const bySlug = new Map(rows.map((r) => [r.slug, r]));
  const result = new Map(bySlug);
  for (const [from, to] of Object.entries(renames)) {
    const old = bySlug.get(from);
    if (!old) continue; // Already renamed, or never existed: nothing to do.
    if (!seedSlugs.has(to)) plan.blocked.push(`${kind} rename ${from} → ${to}: the seed files have no ${kind} "${to}"`);
    else if (bySlug.has(to)) plan.blocked.push(`${kind} rename ${from} → ${to}: both already exist`);
    else {
      plan.renamed.push(`${kind} ${from} → ${to}`);
      result.delete(from);
      result.set(to, old);
    }
  }
  return result;
}

/** How many comments, follows and (for problems) suggestions point at each problem or organization, by id. */
async function discussionCounts(db: Db, column: "problemId" | "organizationId"): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  // Only problems take suggestions.
  const counted =
    column === "problemId"
      ? [comments.problemId, follows.problemId, suggestions.problemId]
      : [comments.organizationId, follows.organizationId];
  for (const target of counted) {
    const rows = await db.select({ id: target, n: count() }).from(target.table).where(isNotNull(target)).groupBy(target);
    for (const { id, n } of rows) if (id) counts.set(id, (counts.get(id) ?? 0) + n);
  }
  return counts;
}

/**
 * Work out how to make the database's official content match the seed files,
 * without writing anything. Only official rows are touched: anything people
 * suggest on the site is left alone.
 */
export async function planSync(db: Db, graph: SeedGraph, renames: Renames = {}): Promise<SyncPlan> {
  const errors = validateGraph(graph);
  if (errors.length) throw new Error(`Invalid seed graph:\n${errors.join("\n")}`);
  const plan: SyncPlan = {
    renamed: [],
    added: [],
    changed: [],
    removed: [],
    blocked: [],
    deletions: { problems: [], organizations: [], links: [], work: [], effortProblems: [], analyses: [] },
  };

  // Problems.
  const problemRows = await db.select().from(problems).where(eq(problems.status, "official"));
  const seedProblems = new Set(graph.problems.map((p) => p.slug));
  const problemBySlug = applyRenames("problem", problemRows, renames.problems ?? {}, seedProblems, plan);
  const colors = colorKeys(graph);
  for (const p of graph.problems) {
    const row = problemBySlug.get(p.slug);
    if (!row) plan.added.push(`problem ${p.slug}`);
    else {
      const changed = differences(row, problemFields(p, colors.get(p.slug) ?? null));
      if (changed.length) plan.changed.push(`problem ${p.slug}: ${changed.join(", ")}`);
    }
  }
  const problemDiscussion = await discussionCounts(db, "problemId");
  for (const [slug, row] of problemBySlug) {
    if (seedProblems.has(slug)) continue;
    const discussion = problemDiscussion.get(row.id) ?? 0;
    if (discussion) plan.blocked.push(removalBlocked("problem", slug, discussion, "renames.problems"));
    else {
      plan.removed.push(`problem ${slug}`);
      plan.deletions.problems.push(row.id);
    }
  }
  const slugOfProblem = new Map([...problemBySlug].map(([slug, row]) => [row.id, slug]));

  // Organizations.
  const orgRows = await db.select().from(organizations).where(eq(organizations.status, "official"));
  const seedOrgs = new Set(graph.organizations.map((o) => o.slug));
  const orgBySlug = applyRenames("organization", orgRows, renames.organizations ?? {}, seedOrgs, plan);
  for (const o of graph.organizations) {
    const row = orgBySlug.get(o.slug);
    if (!row) plan.added.push(`organization ${o.slug}`);
    else {
      const changed = differences(row, organizationFields(o));
      if (changed.length) plan.changed.push(`organization ${o.slug}: ${changed.join(", ")}`);
    }
  }
  const orgDiscussion = await discussionCounts(db, "organizationId");
  for (const [slug, row] of orgBySlug) {
    if (seedOrgs.has(slug)) continue;
    const discussion = orgDiscussion.get(row.id) ?? 0;
    if (discussion) plan.blocked.push(removalBlocked("organization", slug, discussion, "renames.organizations"));
    else {
      plan.removed.push(`organization ${slug}`);
      plan.deletions.organizations.push(row.id);
    }
  }
  const slugOfOrg = new Map([...orgBySlug].map(([slug, row]) => [row.id, slug]));

  // Links and their current scores.
  const linkRows = await db.select().from(links).where(eq(links.status, "official"));
  const linkByKey = new Map(
    linkRows.map((l) => [`${slugOfProblem.get(l.parentId)} → ${slugOfProblem.get(l.childId)}`, l]),
  );
  for (const l of graph.links) {
    const key = `${l.parent} → ${l.child}`;
    const row = linkByKey.get(key);
    if (!row) {
      plan.added.push(`link ${key}`);
      continue;
    }
    const [current] = await db
      .select()
      .from(priorityScores)
      .where(and(eq(priorityScores.linkId, row.id), eq(priorityScores.status, "official")))
      .orderBy(desc(priorityScores.createdAt))
      .limit(1);
    if (!sameScore(current, l.priority)) plan.changed.push(`link ${key}: score`);
  }
  const seedLinks = new Set(graph.links.map((l) => `${l.parent} → ${l.child}`));
  for (const [key, row] of linkByKey) {
    if (seedLinks.has(key)) continue;
    plan.removed.push(`link ${key}`);
    plan.deletions.links.push(row.id);
  }

  // Which organizations work on which problems.
  const workRows = await db.select().from(problemOrganizations).where(eq(problemOrganizations.status, "official"));
  const workByKey = new Map(
    workRows.map((w) => [`${slugOfOrg.get(w.organizationId)} on ${slugOfProblem.get(w.problemId)}`, w]),
  );
  for (const w of graph.work) {
    const key = `${w.organization} on ${w.problem}`;
    const row = workByKey.get(key);
    if (!row) plan.added.push(`work ${key}`);
    else if (row.note !== w.note) plan.changed.push(`work ${key}: note`);
  }
  const seedWork = new Set(graph.work.map((w) => `${w.organization} on ${w.problem}`));
  for (const [key, row] of workByKey) {
    if (seedWork.has(key)) continue;
    plan.removed.push(`work ${key}`);
    plan.deletions.work.push(row.id);
  }

  // Effort estimates: the newest official row per problem is the current one.
  const effortRows = await db
    .select()
    .from(effortEstimates)
    .where(eq(effortEstimates.status, "official"))
    .orderBy(desc(effortEstimates.createdAt));
  const currentEffort = new Map<string, EffortRow>();
  for (const e of effortRows) if (!currentEffort.has(e.problemId)) currentEffort.set(e.problemId, e);
  const effortBySlug = new Map([...currentEffort].map(([problemId, e]) => [slugOfProblem.get(problemId), e]));
  for (const { problem, ...e } of graph.efforts) {
    const row = effortBySlug.get(problem);
    if (!row) plan.added.push(`effort for ${problem}`);
    else if (!sameEffort(row, e)) plan.changed.push(`effort for ${problem}`);
  }
  const seedEfforts = new Set(graph.efforts.map((e) => e.problem));
  for (const [slug, row] of effortBySlug) {
    if (!slug || seedEfforts.has(slug)) continue;
    plan.removed.push(`effort for ${slug}`);
    plan.deletions.effortProblems.push(row.problemId);
  }

  // Analysis elsewhere: one row per problem and URL.
  const analysisRows = await db.select().from(externalAnalyses).where(eq(externalAnalyses.status, "official"));
  const analysisByKey = new Map(analysisRows.map((a) => [`${a.url} on ${slugOfProblem.get(a.problemId)}`, a]));
  for (const { problem, ...a } of graph.analyses) {
    const key = `${a.url} on ${problem}`;
    const row = analysisByKey.get(key);
    if (!row) plan.added.push(`analysis ${key}`);
    else {
      const changed = differences(row, a);
      if (changed.length) plan.changed.push(`analysis ${key}: ${changed.join(", ")}`);
    }
  }
  const seedAnalyses = new Set(graph.analyses.map((a) => `${a.url} on ${a.problem}`));
  for (const [key, row] of analysisByKey) {
    if (seedAnalyses.has(key)) continue;
    plan.removed.push(`analysis ${key}`);
    plan.deletions.analyses.push(row.id);
  }

  return plan;
}

function removalBlocked(kind: "problem" | "organization", slug: string, discussion: number, renameKey: string): string {
  const what = kind === "problem" ? "comment(s), follow(s) or suggestion(s)" : "comment(s) or follow(s)";
  return (
    `${kind} ${slug} is gone from the seed files but has ${discussion} ${what}, which deleting it would ` +
    `delete too. If it was renamed, add it to ${renameKey} in seed/renames.ts; otherwise keep it in the seed files.`
  );
}

/**
 * Make the database's official content match the seed files: rename, add,
 * update, then remove what the seed files dropped. Refuses (before writing
 * anything) if that would delete a page people have commented on, follow or made suggestions on.
 * Not one transaction — Neon's HTTP driver has none — but every step is
 * idempotent, so re-running after a failure finishes the job.
 */
export async function syncContent(db: Db, graph: SeedGraph, renames: Renames = {}): Promise<SyncPlan> {
  const plan = await planSync(db, graph, renames);
  if (plan.blocked.length) throw new Error(`Content sync refused:\n${plan.blocked.map((b) => `- ${b}`).join("\n")}`);

  for (const [table, map] of [
    [problems, renames.problems ?? {}],
    [organizations, renames.organizations ?? {}],
  ] as const) {
    for (const [from, to] of Object.entries(map))
      await db.update(table).set({ slug: to }).where(and(eq(table.slug, from), eq(table.status, "official")));
  }

  await seedDb(db, graph);

  const { deletions } = plan;
  if (deletions.links.length) await db.delete(links).where(inArray(links.id, deletions.links));
  if (deletions.work.length) await db.delete(problemOrganizations).where(inArray(problemOrganizations.id, deletions.work));
  if (deletions.analyses.length) await db.delete(externalAnalyses).where(inArray(externalAnalyses.id, deletions.analyses));
  if (deletions.effortProblems.length)
    await db
      .delete(effortEstimates)
      .where(and(inArray(effortEstimates.problemId, deletions.effortProblems), eq(effortEstimates.status, "official")));
  if (deletions.problems.length) await db.delete(problems).where(inArray(problems.id, deletions.problems));
  if (deletions.organizations.length)
    await db.delete(organizations).where(inArray(organizations.id, deletions.organizations));
  return plan;
}

/** The plan as text for the terminal or the build log. */
export function describePlan(plan: SyncPlan): string {
  if (isEmptyPlan(plan)) return "Content already matches the seed files.";
  const section = (title: string, lines: string[]) =>
    lines.length ? [`${title} (${lines.length}):`, ...lines.map((l) => `  ${l}`)] : [];
  return [
    ...section("Refused", plan.blocked),
    ...section("Rename", plan.renamed),
    ...section("Add", plan.added),
    ...section("Change", plan.changed),
    ...section("Remove", plan.removed),
  ].join("\n");
}
