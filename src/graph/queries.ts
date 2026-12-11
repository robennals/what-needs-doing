import { and, asc, desc, eq, inArray, ne } from "drizzle-orm";
import type { Db } from "@/src/db/client";
import { links, priorityScores, problems, type ItemStatus, type PriorityKey, type Source } from "@/src/db/schema";

export type ProblemCard = {
  slug: string;
  title: string;
  summary: string;
  isGoal: boolean;
  isMeta: boolean;
  status: ItemStatus;
};

/** A link's current priority: how much the child would help solve the parent, and why. */
export type Priority = { score: number; justification: string; sources: Source[] };

/** A problem seen across a link: its card plus that link's priority and status. */
export type LinkedCard = ProblemCard & { priority: Priority | null; linkStatus: ItemStatus };

export type ProblemPage = {
  problem: ProblemCard & { description: string; priorityKey: PriorityKey | null };
  parents: LinkedCard[];
  children: LinkedCard[];
};

type ProblemRow = typeof problems.$inferSelect;

/** Each link's newest official priority. */
async function prioritiesFor(db: Db, linkIds: string[]): Promise<Map<string, Priority>> {
  const latest = new Map<string, Priority>();
  if (linkIds.length === 0) return latest;
  const rows = await db
    .select()
    .from(priorityScores)
    .where(and(inArray(priorityScores.linkId, linkIds), eq(priorityScores.status, "official")))
    .orderBy(desc(priorityScores.createdAt));
  for (const { linkId, score, justification, sources } of rows)
    if (!latest.has(linkId)) latest.set(linkId, { score, justification, sources });
  return latest;
}

function toCard(row: ProblemRow): ProblemCard {
  return { slug: row.slug, title: row.title, summary: row.summary, isGoal: row.isGoal, isMeta: row.isMeta, status: row.status };
}

/** Not yet approved: either the problem itself or the link to it is only suggested. */
export function isSuggested(card: LinkedCard): boolean {
  return card.status !== "official" || card.linkStatus !== "official";
}

/** Official items first, then by priority (unrated last), then title. */
function compareLinked(a: LinkedCard, b: LinkedCard): number {
  return (
    Number(isSuggested(a)) - Number(isSuggested(b)) ||
    (b.priority?.score ?? 0) - (a.priority?.score ?? 0) ||
    a.title.localeCompare(b.title)
  );
}

/** Official top-level goals in alphabetical order: the home page shows them unranked. */
export async function getGoals(db: Db): Promise<ProblemCard[]> {
  const rows = await db
    .select()
    .from(problems)
    .where(and(eq(problems.isGoal, true), eq(problems.status, "official")))
    .orderBy(asc(problems.title));
  return rows.map(toCard);
}

/** Links on one side of a problem (its children or its parents), excluding rejected links and problems. */
async function linkedProblems(db: Db, problemId: string, direction: "children" | "parents") {
  const [here, there] = direction === "children" ? [links.parentId, links.childId] : [links.childId, links.parentId];
  return db
    .select({ link: links, problem: problems })
    .from(links)
    .innerJoin(problems, eq(problems.id, there))
    .where(and(eq(here, problemId), ne(links.status, "rejected"), ne(problems.status, "rejected")));
}

export async function getProblemPage(db: Db, slug: string): Promise<ProblemPage | null> {
  const [row] = await db
    .select()
    .from(problems)
    .where(and(eq(problems.slug, slug), ne(problems.status, "rejected")));
  if (!row) return null;

  const [childRows, parentRows] = await Promise.all([
    linkedProblems(db, row.id, "children"),
    linkedProblems(db, row.id, "parents"),
  ]);
  const priority = await prioritiesFor(db, [...childRows, ...parentRows].map((l) => l.link.id));

  const toLinked = ({ link, problem }: (typeof childRows)[number]): LinkedCard => ({
    ...toCard(problem),
    priority: priority.get(link.id) ?? null,
    linkStatus: link.status,
  });

  return {
    problem: { ...toCard(row), description: row.description, priorityKey: row.priorityKey },
    parents: parentRows.map(toLinked).sort(compareLinked),
    children: childRows.map(toLinked).sort(compareLinked),
  };
}

export async function getAllSlugs(db: Db): Promise<string[]> {
  const rows = await db.select({ slug: problems.slug }).from(problems).where(ne(problems.status, "rejected"));
  return rows.map((r) => r.slug);
}
