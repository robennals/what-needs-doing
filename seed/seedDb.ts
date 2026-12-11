import { and, desc, eq } from "drizzle-orm";
import type { Db } from "@/src/db/client";
import { links, priorityScores, problems, severityScores } from "@/src/db/schema";
import { validateGraph, type SeedGraph, type SeedScore } from "@/src/graph/validate";

const sameScore = (a: { score: number; justification: string } | undefined, b: SeedScore) =>
  a?.score === b.score && a.justification === b.justification;

/**
 * Load a seed graph as official content. Safe to re-run: problems and links
 * are upserted, and a score row is only added when it differs from the
 * current one (so changed scores keep their history).
 */
export async function seedDb(db: Db, graph: SeedGraph): Promise<void> {
  const errors = validateGraph(graph);
  if (errors.length) throw new Error(`Invalid seed graph:\n${errors.join("\n")}`);

  const ids = new Map<string, string>();
  for (const p of graph.problems) {
    const values = {
      slug: p.slug,
      title: p.title,
      summary: p.summary,
      description: p.description,
      isGoal: p.isGoal ?? false,
      isMeta: p.isMeta ?? false,
      priorityKey: p.priorityKey ?? null,
      status: "official" as const,
    };
    const [row] = await db
      .insert(problems)
      .values(values)
      .onConflictDoUpdate({ target: problems.slug, set: values })
      .returning({ id: problems.id });
    ids.set(p.slug, row.id);

    if (p.severity) {
      const [current] = await db
        .select()
        .from(severityScores)
        .where(and(eq(severityScores.problemId, row.id), eq(severityScores.status, "official")))
        .orderBy(desc(severityScores.createdAt))
        .limit(1);
      if (!sameScore(current, p.severity))
        await db.insert(severityScores).values({ problemId: row.id, ...p.severity, status: "official" });
    }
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
}
