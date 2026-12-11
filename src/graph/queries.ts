import { and, asc, desc, eq, inArray, ne } from "drizzle-orm";
import type { Db } from "@/src/db/client";
import {
  links,
  priorityScores,
  problems,
  severityScores,
  type ItemStatus,
  type PriorityKey,
  type Source,
} from "@/src/db/schema";

export type ProblemCard = {
  slug: string;
  title: string;
  summary: string;
  isGoal: boolean;
  isMeta: boolean;
  status: ItemStatus;
  severity: number | null;
};

/** A problem seen across a link: its card plus that link's priority and status. */
export type LinkedCard = ProblemCard & { priority: number | null; linkStatus: ItemStatus };

export type ProblemPage = {
  problem: ProblemCard & { description: string; priorityKey: PriorityKey | null };
  parents: LinkedCard[];
  children: LinkedCard[];
  severityJustification: string | null;
  severitySources: Source[];
};

type ProblemRow = typeof problems.$inferSelect;
type ScoreRow = { score: number; justification: string; sources: Source[] };

/** Newest official score per key; rows must arrive newest first. */
function latestBy<K extends string>(rows: (ScoreRow & Record<K, string>)[], key: K): Map<string, ScoreRow> {
  const latest = new Map<string, ScoreRow>();
  for (const row of rows) if (!latest.has(row[key])) latest.set(row[key], row);
  return latest;
}

async function severitiesFor(db: Db, problemIds: string[]) {
  if (problemIds.length === 0) return new Map<string, ScoreRow>();
  const rows = await db
    .select()
    .from(severityScores)
    .where(and(inArray(severityScores.problemId, problemIds), eq(severityScores.status, "official")))
    .orderBy(desc(severityScores.createdAt));
  return latestBy(rows, "problemId");
}

async function prioritiesFor(db: Db, linkIds: string[]) {
  if (linkIds.length === 0) return new Map<string, ScoreRow>();
  const rows = await db
    .select()
    .from(priorityScores)
    .where(and(inArray(priorityScores.linkId, linkIds), eq(priorityScores.status, "official")))
    .orderBy(desc(priorityScores.createdAt));
  return latestBy(rows, "linkId");
}

function toCard(row: ProblemRow, severity: number | null): ProblemCard {
  return {
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    isGoal: row.isGoal,
    isMeta: row.isMeta,
    status: row.status,
    severity,
  };
}

/** Not yet approved: either the problem itself or the link to it is only suggested. */
export function isSuggested(card: LinkedCard): boolean {
  return card.status !== "official" || card.linkStatus !== "official";
}

/** Official items first, then by priority (unrated last), then title. */
function compareLinked(a: LinkedCard, b: LinkedCard): number {
  return Number(isSuggested(a)) - Number(isSuggested(b)) || (b.priority ?? 0) - (a.priority ?? 0) || a.title.localeCompare(b.title);
}

/** Official top-level goals in alphabetical order: the home page shows them unranked. */
export async function getGoals(db: Db): Promise<ProblemCard[]> {
  const rows = await db
    .select()
    .from(problems)
    .where(and(eq(problems.isGoal, true), eq(problems.status, "official")))
    .orderBy(asc(problems.title));
  const severity = await severitiesFor(db, rows.map((r) => r.id));
  return rows.map((r) => toCard(r, severity.get(r.id)?.score ?? null));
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
  const linked = [...childRows, ...parentRows];
  const [severity, priority] = await Promise.all([
    severitiesFor(db, [row.id, ...linked.map((l) => l.problem.id)]),
    prioritiesFor(db, linked.map((l) => l.link.id)),
  ]);

  const toLinked = ({ link, problem }: (typeof linked)[number]): LinkedCard => ({
    ...toCard(problem, severity.get(problem.id)?.score ?? null),
    priority: priority.get(link.id)?.score ?? null,
    linkStatus: link.status,
  });

  const own = severity.get(row.id);
  return {
    problem: { ...toCard(row, own?.score ?? null), description: row.description, priorityKey: row.priorityKey },
    parents: parentRows.map(toLinked).sort(compareLinked),
    children: childRows.map(toLinked).sort(compareLinked),
    severityJustification: own?.justification ?? null,
    severitySources: own?.sources ?? [],
  };
}

export async function getAllSlugs(db: Db): Promise<string[]> {
  const rows = await db.select({ slug: problems.slug }).from(problems).where(ne(problems.status, "rejected"));
  return rows.map((r) => r.slug);
}
