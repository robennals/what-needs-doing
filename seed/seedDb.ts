import { and, desc, eq } from "drizzle-orm";
import type { Db } from "@/src/db/client";
import { effortEstimates, externalAnalyses, links, organizations, priorityScores, problemOrganizations, problems, type Source } from "@/src/db/schema";
import { colorKeys, type ColorKey } from "@/src/graph/colors";
import {
  validateGraph,
  type SeedEffort,
  type SeedGraph,
  type SeedOrganization,
  type SeedProblem,
  type SeedScore,
} from "@/src/graph/validate";

const sameSources = (a: Source[], b: Source[]) =>
  a.length === b.length && a.every((s, i) => s.title === b[i].title && s.url === b[i].url);

export const sameScore = (a: SeedScore | undefined, b: SeedScore) =>
  a?.score === b.score && a.justification === b.justification && sameSources(a.sources, b.sources);

export type EffortRow = typeof effortEstimates.$inferSelect;

export const sameEffort = (a: EffortRow | undefined, b: Omit<SeedEffort, "problem">) =>
  a?.usdPerYear === (b.usdPerYear ?? null) &&
  a.people === (b.people ?? null) &&
  a.year === b.year &&
  a.justification === b.justification &&
  sameSources(a.sources, b.sources);

/** The columns a seed problem sets, apart from its slug and status; `colorKey` comes from `colorKeys` on the whole graph. */
export const problemFields = (p: SeedProblem, colorKey: ColorKey) => ({
  title: p.title,
  summary: p.summary,
  description: p.description,
  isGoal: p.isGoal ?? false,
  isMeta: p.isMeta ?? false,
  priorityKey: p.priorityKey ?? null,
  magnitude: p.magnitude ?? null,
  colorKey,
});

/** The columns a seed organization sets, apart from its slug and status. */
export const organizationFields = (o: SeedOrganization) => ({ name: o.name, kind: o.kind, url: o.url, summary: o.summary });

/**
 * Add and update everything in a seed graph as official content. It never
 * deletes; for a database people use, go through `syncContent` (in
 * `sync.ts`), which also removes what the seed files dropped and protects
 * pages with comments. Safe to re-run: problems and links are upserted by
 * slug, so their ids (and the comments on them) stay the same, and a score
 * row is only added when it differs from the current one (so changed scores
 * keep their history). Organizations and their work are upserted; effort
 * estimates keep history like scores. Outside analyses are upserted by
 * problem and URL.
 */
export async function seedDb(db: Db, graph: SeedGraph): Promise<void> {
  const errors = validateGraph(graph);
  if (errors.length) throw new Error(`Invalid seed graph:\n${errors.join("\n")}`);

  const colors = colorKeys(graph);
  const ids = new Map<string, string>();
  for (const p of graph.problems) {
    const values = { slug: p.slug, ...problemFields(p, colors.get(p.slug) ?? null), status: "official" as const };
    const [row] = await db
      .insert(problems)
      .values(values)
      .onConflictDoUpdate({ target: problems.slug, set: values })
      .returning({ id: problems.id });
    ids.set(p.slug, row.id);
  }

  const idOf = (slug: string) => {
    const id = ids.get(slug);
    if (!id) throw new Error(`No problem with slug "${slug}"`);
    return id;
  };

  for (const l of graph.links) {
    const [link] = await db
      .insert(links)
      .values({ parentId: idOf(l.parent), childId: idOf(l.child), status: "official" })
      .onConflictDoUpdate({ target: [links.parentId, links.childId], set: { status: "official" } })
      .returning({ id: links.id });
    const [current] = await db
      .select()
      .from(priorityScores)
      .where(and(eq(priorityScores.linkId, link.id), eq(priorityScores.status, "official")))
      .orderBy(desc(priorityScores.createdAt))
      .limit(1);
    if (!sameScore(current, l.priority))
      await db.insert(priorityScores).values({ linkId: link.id, ...l.priority, status: "official" });
  }

  const orgIds = new Map<string, string>();
  for (const o of graph.organizations) {
    const values = { slug: o.slug, ...organizationFields(o), status: "official" as const };
    const [row] = await db
      .insert(organizations)
      .values(values)
      .onConflictDoUpdate({ target: organizations.slug, set: values })
      .returning({ id: organizations.id });
    orgIds.set(o.slug, row.id);
  }

  for (const w of graph.work) {
    const organizationId = orgIds.get(w.organization);
    if (!organizationId) throw new Error(`No organization with slug "${w.organization}"`);
    await db
      .insert(problemOrganizations)
      .values({ problemId: idOf(w.problem), organizationId, note: w.note, status: "official" })
      .onConflictDoUpdate({
        target: [problemOrganizations.problemId, problemOrganizations.organizationId],
        set: { note: w.note, status: "official" },
      });
  }

  for (const { problem, ...e } of graph.efforts) {
    const problemId = idOf(problem);
    const [current] = await db
      .select()
      .from(effortEstimates)
      .where(and(eq(effortEstimates.problemId, problemId), eq(effortEstimates.status, "official")))
      .orderBy(desc(effortEstimates.createdAt))
      .limit(1);
    if (!sameEffort(current, e)) await db.insert(effortEstimates).values({ ...e, problemId, status: "official" });
  }

  for (const { problem, ...a } of graph.analyses) {
    const values = { ...a, problemId: idOf(problem), status: "official" as const };
    await db
      .insert(externalAnalyses)
      .values(values)
      .onConflictDoUpdate({ target: [externalAnalyses.problemId, externalAnalyses.url], set: values });
  }
}
