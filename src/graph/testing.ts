import type { Db } from "@/src/db/client";
import { links, priorityScores, problems, severityScores } from "@/src/db/schema";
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
  if (priority !== null) {
    await db.insert(priorityScores).values({ linkId: link.id, score: priority, justification: "", status: "official" });
  }
  return link;
}

export async function addSeverity(db: Db, problemId: string, score: number, createdAt?: Date) {
  await db
    .insert(severityScores)
    .values({ problemId, score, justification: `severity ${score}`, status: "official", ...(createdAt ? { createdAt } : {}) });
}
