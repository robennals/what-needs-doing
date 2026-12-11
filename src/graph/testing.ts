import type { Db } from "@/src/db/client";
import { links, priorityScores, problems } from "@/src/db/schema";
import type { ItemStatus } from "@/src/db/schema";

/** Test helpers for building small graphs. */
export async function addProblem(
  db: Db,
  slug: string,
  opts: { isGoal?: boolean; isMeta?: boolean; status?: ItemStatus; title?: string } = {},
) {
  const [row] = await db
    .insert(problems)
    .values({
      slug,
      title: opts.title ?? slug,
      summary: `${slug} summary`,
      description: "",
      isGoal: opts.isGoal ?? false,
      isMeta: opts.isMeta ?? false,
      status: opts.status ?? "official",
    })
    .returning();
  return row;
}

export async function addLink(
  db: Db,
  parentId: string,
  childId: string,
  priority: number | null,
  status: ItemStatus = "official",
) {
  const [link] = await db.insert(links).values({ parentId, childId, status }).returning();
  if (priority !== null) await addPriority(db, link.id, priority);
  return link;
}

/** Adds an official priority whose justification is "priority <n>" and whose one source is "source <n>". */
export async function addPriority(db: Db, linkId: string, score: number, createdAt?: Date) {
  await db.insert(priorityScores).values({
    linkId,
    score,
    justification: `priority ${score}`,
    sources: [{ title: `source ${score}`, url: `https://example.org/${score}` }],
    status: "official",
    ...(createdAt ? { createdAt } : {}),
  });
}
