import { and, asc, eq, getTableName, inArray, ne, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Db } from "@/src/db/client";
import {
  externalAnalyses,
  links,
  organizations,
  problemOrganizations,
  problems,
  type ItemStatus,
  type Magnitude,
  type OrganizationKind,
  type PriorityKey,
  type Source,
} from "@/src/db/schema";
import type { ColorKey } from "./colors";
import { underServedAmong, type EffortFigures, type Sibling, type UnderServed } from "./effort";
import type { SearchEntry } from "@/src/search/search";

/*
 * Each page loads only the rows it shows. Two things on a page depend on
 * problems further away: a card's colour, which is stored on each problem
 * (see `colorKeys`), and the under-served flags, which compare a problem with
 * its siblings, so a problem page also loads its parents' other sub-problems
 * (just their stars and effort figures). The newest official score and effort
 * estimate are picked inside each query, using their (id, created_at) indexes.
 */

export type ProblemCard = {
  slug: string;
  title: string;
  summary: string;
  isGoal: boolean;
  isMeta: boolean;
  status: ItemStatus;
  colorKey: ColorKey;
  /** How big the problem is, in one line, with its source if it has one. */
  magnitude: Magnitude | null;
};

/** A link's current priority: how much the child would help solve the parent, and why. */
export type Priority = { score: number; justification: string; sources: Source[] };

/** Roughly how much money and how many people currently go into a problem. */
export type Effort = {
  usdPerYear: number | null;
  people: number | null;
  year: number;
  justification: string;
  sources: Source[];
};

/**
 * A problem seen across a link: its card, that link's priority and status,
 * the problem's current effort, and whether the link's child is under-served
 * among its parent's sub-problems.
 */
export type LinkedCard = ProblemCard & {
  priority: Priority | null;
  linkStatus: ItemStatus;
  effort: Effort | null;
  underServed: UnderServed | null;
};

export type Organization = { slug: string; name: string; kind: OrganizationKind; url: string; summary: string; status: ItemStatus };

/** An organization working on a problem, with what it does there. */
export type OrganizationWork = Organization & { note: string };

/** Someone else's analysis of a problem, and what it covers that we don't. */
export type ExternalAnalysis = { title: string; url: string; publisher: string; note: string; status: ItemStatus };

export type ProblemPage = {
  problem: ProblemCard & { description: string; priorityKey: PriorityKey | null; effort: Effort | null };
  parents: LinkedCard[];
  children: LinkedCard[];
  /** Organizations working on this problem itself. */
  organizations: OrganizationWork[];
  /** Organizations working on each sub-problem, in the sub-problems' order; sub-problems with none are left out. */
  subProblemOrganizations: { problem: LinkedCard; organizations: OrganizationWork[] }[];
  /** Outside analyses of this problem itself, official first; not inherited from parents. */
  analyses: ExternalAnalysis[];
};

/** An organization and the problems it works on, each with what it does there. */
export type OrganizationPage = {
  organization: Organization;
  problems: (ProblemCard & { note: string })[];
};

/** A sub-problem that gets far less than a less important sibling. */
export type UnderServedEntry = { parent: ProblemCard; child: LinkedCard };

// ---- Pieces of queries ----

const parentProblem = alias(problems, "parent_problem");
const childProblem = alias(problems, "child_problem");
type ProblemsTable = typeof problems | typeof parentProblem | typeof childProblem;

/**
 * `problems.id` or an alias's id, always qualified by its table name. The
 * subqueries below need that: in a one-table query Drizzle leaves column names
 * unqualified, and a bare "id" inside a subquery means the subquery's own id.
 */
const idOf = (t: ProblemsTable) => sql`${sql.identifier(getTableName(t))}."id"`;
/** A second copy of `links`, for subqueries that look at links other than the one a row is about. */
const otherLinks = alias(links, "other_links");

/** The columns a card needs, from `problems` or an alias of it. */
const cardColumns = (t: ProblemsTable) => ({
  id: t.id,
  slug: t.slug,
  title: t.title,
  summary: t.summary,
  isGoal: t.isGoal,
  isMeta: t.isMeta,
  status: t.status,
  colorKey: t.colorKey,
  magnitude: t.magnitude,
});

/** The newest official priority of the link in `links` (which these queries never alias). */
const currentPriority = sql<Priority | null>`(
  select jsonb_build_object('score', ps.score, 'justification', ps.justification, 'sources', ps.sources)
  from priority_scores ps
  where ps.link_id = "links"."id" and ps.status = 'official'
  order by ps.created_at desc limit 1)`;

/** The newest official score of the link in `links`, without its explanation. */
const currentScore = sql<number | null>`(
  select ps.score from priority_scores ps
  where ps.link_id = "links"."id" and ps.status = 'official'
  order by ps.created_at desc limit 1)`;

/** A problem's newest official effort estimate. */
const currentEffort = (t: ProblemsTable) => sql<Effort | null>`(
  select jsonb_build_object('usdPerYear', e.usd_per_year, 'people', e.people, 'year', e.year, 'justification', e.justification, 'sources', e.sources)
  from effort_estimates e
  where e.problem_id = ${idOf(t)} and e.status = 'official'
  order by e.created_at desc limit 1)`;

/** A problem's newest official effort figures, without their explanation. */
const currentFigures = (t: ProblemsTable) => sql<EffortFigures | null>`(
  select jsonb_build_object('usdPerYear', e.usd_per_year, 'people', e.people)
  from effort_estimates e
  where e.problem_id = ${idOf(t)} and e.status = 'official'
  order by e.created_at desc limit 1)`;

function toCard({ id: _, ...card }: ProblemCard & { id: string }): ProblemCard {
  return card;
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

/** Links to or from the problem `problemId`, with the card at the far end (`end`), its effort and the link's priority. */
function linksWith(db: Db, problemId: string, end: "child" | "parent") {
  const shown = end === "child" ? childProblem : parentProblem;
  const [shownEnd, thisEnd] = end === "child" ? [links.childId, links.parentId] : [links.parentId, links.childId];
  return db
    .select({ linkStatus: links.status, card: cardColumns(shown), priority: currentPriority, effort: currentEffort(shown) })
    .from(links)
    .innerJoin(shown, eq(shown.id, shownEnd))
    .where(and(eq(thisEnd, problemId), ne(links.status, "rejected"), ne(shown.status, "rejected")));
}

type LinkRow = Awaited<ReturnType<typeof linksWith>>[number];

function toLinkedCard(row: LinkRow, underServed: UnderServed | null): LinkedCard {
  return { ...toCard(row.card), priority: row.priority, linkStatus: row.linkStatus, effort: row.effort, underServed };
}

/** Organizations working on the matching problems, by problem id: official first, then by name; rejected ones left out. */
async function organizationsWhere(db: Db, problemMatches: SQL | undefined): Promise<Map<string, OrganizationWork[]>> {
  const rows = await db
    .select({ organization: organizations, problemId: problemOrganizations.problemId, note: problemOrganizations.note, workStatus: problemOrganizations.status })
    .from(problemOrganizations)
    .innerJoin(organizations, eq(organizations.id, problemOrganizations.organizationId))
    .where(and(problemMatches, ne(problemOrganizations.status, "rejected"), ne(organizations.status, "rejected")));
  const byProblem = new Map<string, OrganizationWork[]>();
  for (const { organization, problemId, note, workStatus } of rows) {
    const official = workStatus === "official" && organization.status === "official";
    const entry: OrganizationWork = {
      slug: organization.slug,
      name: organization.name,
      kind: organization.kind,
      url: organization.url,
      summary: organization.summary,
      note,
      status: official ? "official" : "suggested",
    };
    byProblem.set(problemId, [...(byProblem.get(problemId) ?? []), entry]);
  }
  for (const list of byProblem.values())
    list.sort((a, b) => Number(b.status === "official") - Number(a.status === "official") || a.name.localeCompare(b.name));
  return byProblem;
}

/** A problem's outside analyses: official first, then by publisher and title; rejected ones left out. */
async function analysesFor(db: Db, problemId: string): Promise<ExternalAnalysis[]> {
  const rows = await db
    .select({ title: externalAnalyses.title, url: externalAnalyses.url, publisher: externalAnalyses.publisher, note: externalAnalyses.note, status: externalAnalyses.status })
    .from(externalAnalyses)
    .where(and(eq(externalAnalyses.problemId, problemId), ne(externalAnalyses.status, "rejected")));
  return rows.sort(
    (a, b) =>
      Number(b.status === "official") - Number(a.status === "official") ||
      a.publisher.localeCompare(b.publisher) ||
      a.title.localeCompare(b.title),
  );
}

/** Which of some official siblings are under-served, by slug, grouped by their parent's id. */
function underServedByParent(siblings: (Sibling & { parentId: string })[]): Map<string, Map<string, UnderServed>> {
  const byParent = new Map<string, Sibling[]>();
  for (const { parentId, ...s } of siblings) byParent.set(parentId, [...(byParent.get(parentId) ?? []), s]);
  return new Map([...byParent].map(([parentId, list]) => [parentId, underServedAmong(list)]));
}

// ---- Page queries ----

/**
 * Official top-level goals in alphabetical order, so the home page shows them unranked — except that the meta
 * goal, which people care about for what it helps with rather than for itself, comes last.
 */
export async function getGoals(db: Db): Promise<ProblemCard[]> {
  const rows = await db
    .select(cardColumns(problems))
    .from(problems)
    .where(and(eq(problems.isGoal, true), eq(problems.status, "official")))
    .orderBy(asc(problems.isMeta), asc(problems.title));
  return rows.map(toCard);
}

export async function getProblemPage(db: Db, slug: string): Promise<ProblemPage | null> {
  const [row] = await db
    .select({ card: cardColumns(problems), description: problems.description, priorityKey: problems.priorityKey, effort: currentEffort(problems) })
    .from(problems)
    .where(and(eq(problems.slug, slug), ne(problems.status, "rejected")));
  if (!row) return null;
  const id = row.card.id;

  const parentIds = db.select({ id: otherLinks.parentId }).from(otherLinks).where(and(eq(otherLinks.childId, id), ne(otherLinks.status, "rejected")));
  const childIds = db.select({ id: otherLinks.childId }).from(otherLinks).where(and(eq(otherLinks.parentId, id), ne(otherLinks.status, "rejected")));
  const [childRows, parentRows, siblingRows, orgs, analyses] = await Promise.all([
    linksWith(db, id, "child"),
    linksWith(db, id, "parent"),
    // Every official sub-problem of this problem's parents (this one included), to judge whether it's under-served under each.
    db
      .select({ parentId: links.parentId, slug: childProblem.slug, title: childProblem.title, stars: currentScore, effort: currentFigures(childProblem) })
      .from(links)
      .innerJoin(childProblem, eq(childProblem.id, links.childId))
      .where(and(inArray(links.parentId, parentIds), eq(links.status, "official"), eq(childProblem.status, "official"))),
    organizationsWhere(db, or(eq(problemOrganizations.problemId, id), inArray(problemOrganizations.problemId, childIds))),
    analysesFor(db, id),
  ]);

  const isOfficial = row.card.status === "official";
  const underMe = isOfficial
    ? underServedAmong(
        childRows
          .filter((c) => c.linkStatus === "official" && c.card.status === "official")
          .map((c) => ({ slug: c.card.slug, title: c.card.title, stars: c.priority?.score ?? null, effort: c.effort })),
      )
    : new Map<string, UnderServed>();
  const underParents = underServedByParent(siblingRows);

  const children = childRows.map((c) => ({ id: c.card.id, card: toLinkedCard(c, underMe.get(c.card.slug) ?? null) }));
  children.sort((a, b) => compareLinked(a.card, b.card));
  const parents = parentRows.map((p) =>
    toLinkedCard(p, isOfficial && p.card.status === "official" && p.linkStatus === "official" ? (underParents.get(p.card.id)?.get(slug) ?? null) : null),
  );

  return {
    problem: { ...toCard(row.card), description: row.description, priorityKey: row.priorityKey, effort: row.effort },
    parents: parents.sort(compareLinked),
    children: children.map((c) => c.card),
    organizations: orgs.get(id) ?? [],
    subProblemOrganizations: children.flatMap((c) => {
      const list = orgs.get(c.id) ?? [];
      return list.length ? [{ problem: c.card, organizations: list }] : [];
    }),
    analyses,
  };
}

/** Every under-served (parent, sub-problem) pair, starkest gap first. */
export async function getUnderServed(db: Db): Promise<UnderServedEntry[]> {
  // First just the figures the comparison needs, for every official link between official problems…
  const officialLinks = await db
    .select({ parentId: links.parentId, slug: childProblem.slug, title: childProblem.title, stars: currentScore, effort: currentFigures(childProblem) })
    .from(links)
    .innerJoin(childProblem, eq(childProblem.id, links.childId))
    .innerJoin(parentProblem, eq(parentProblem.id, links.parentId))
    .where(and(eq(links.status, "official"), eq(childProblem.status, "official"), eq(parentProblem.status, "official")));
  const flagged = [...underServedByParent(officialLinks)].filter(([, found]) => found.size > 0);
  if (flagged.length === 0) return [];

  // …then the cards for just the flagged pairs.
  const flaggedParents = flagged.map(([parentId]) => parentId);
  const [parentRows, childRows] = await Promise.all([
    db.select(cardColumns(problems)).from(problems).where(inArray(problems.id, flaggedParents)),
    db
      .select({ parentId: links.parentId, linkStatus: links.status, card: cardColumns(childProblem), priority: currentPriority, effort: currentEffort(childProblem) })
      .from(links)
      .innerJoin(childProblem, eq(childProblem.id, links.childId))
      .where(and(inArray(links.parentId, flaggedParents), eq(links.status, "official"), eq(childProblem.status, "official"))),
  ]);
  const parentById = new Map(parentRows.map((p) => [p.id, toCard(p)]));
  const found = new Map(flagged);
  return childRows
    .flatMap((c) => {
      const underServed = found.get(c.parentId)?.get(c.card.slug);
      const parent = parentById.get(c.parentId);
      return underServed && parent ? [{ parent, child: toLinkedCard(c, underServed) }] : [];
    })
    .sort((a, b) => (b.child.underServed?.ratio ?? 0) - (a.child.underServed?.ratio ?? 0));
}

export async function getOrganizationPage(db: Db, slug: string): Promise<OrganizationPage | null> {
  const isThisOrganization = and(eq(organizations.slug, slug), ne(organizations.status, "rejected"));
  const [[org], work] = await Promise.all([
    db
      .select({ slug: organizations.slug, name: organizations.name, kind: organizations.kind, url: organizations.url, summary: organizations.summary, status: organizations.status })
      .from(organizations)
      .where(isThisOrganization),
    db
      .select({ note: problemOrganizations.note, card: cardColumns(problems) })
      .from(problemOrganizations)
      .innerJoin(organizations, eq(organizations.id, problemOrganizations.organizationId))
      .innerJoin(problems, eq(problems.id, problemOrganizations.problemId))
      .where(and(isThisOrganization, ne(problemOrganizations.status, "rejected"), ne(problems.status, "rejected"))),
  ]);
  if (!org) return null;
  return {
    organization: org,
    problems: work.map((w) => ({ ...toCard(w.card), note: w.note })).sort((a, b) => a.title.localeCompare(b.title)),
  };
}

/** Every organization page, for building them all at deploy time. */
export async function getAllOrganizationSlugs(db: Db): Promise<string[]> {
  const rows = await db.select({ slug: organizations.slug }).from(organizations).where(ne(organizations.status, "rejected"));
  return rows.map((r) => r.slug);
}

/** Every problem page, for building them all at deploy time. */
export async function getAllSlugs(db: Db): Promise<string[]> {
  const rows = await db.select({ slug: problems.slug }).from(problems).where(ne(problems.status, "rejected"));
  return rows.map((r) => r.slug);
}

/** Everything the search box can find: every problem and organization that hasn't been rejected. */
export async function getSearchIndex(db: Db): Promise<SearchEntry[]> {
  const [problemRows, orgRows] = await Promise.all([
    db
      .select({ slug: problems.slug, title: problems.title, summary: problems.summary, colorKey: problems.colorKey })
      .from(problems)
      .where(ne(problems.status, "rejected")),
    db
      .select({ slug: organizations.slug, name: organizations.name, summary: organizations.summary })
      .from(organizations)
      .where(ne(organizations.status, "rejected")),
  ]);
  return [
    ...problemRows.map((p): SearchEntry => ({ kind: "problem", ...p, href: `/p/${p.slug}` })),
    ...orgRows.map((o): SearchEntry => ({ kind: "organization", slug: o.slug, title: o.name, summary: o.summary, href: `/o/${o.slug}`, colorKey: null })),
  ];
}

/** Just enough about a problem to head another page about it (such as its discussion). */
export async function getProblemHeader(db: Db, slug: string): Promise<{ id: string; slug: string; title: string; colorKey: ColorKey } | null> {
  const [row] = await db
    .select({ id: problems.id, slug: problems.slug, title: problems.title, colorKey: problems.colorKey })
    .from(problems)
    .where(and(eq(problems.slug, slug), ne(problems.status, "rejected")));
  return row ?? null;
}
