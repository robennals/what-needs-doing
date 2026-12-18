import { and, asc, desc, eq, inArray, ne } from "drizzle-orm";
import type { Db } from "@/src/db/client";
import {
  effortEstimates,
  externalAnalyses,
  links,
  organizations,
  priorityScores,
  problemOrganizations,
  problems,
  type ItemStatus,
  type Magnitude,
  type OrganizationKind,
  type PriorityKey,
  type Source,
} from "@/src/db/schema";
import { underServedAmong, type UnderServed } from "./effort";
import type { SearchEntry } from "@/src/search/search";

/** Which colour a problem is drawn in: a goal's slug, "meta", or null for none. */
export type ColorKey = string | null;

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
  /** Whether any organization works on a problem below the sub-problems, so an empty list above doesn't mean nobody is on it. */
  hasDeeperOrganizations: boolean;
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

type ProblemRow = typeof problems.$inferSelect;
type GraphLink = { id: string; parentId: string; childId: string; status: ItemStatus; priority: Priority | null };

/**
 * Every non-rejected problem and link, with current priorities and effort.
 * Colours and under-served flags depend on problems far from the one being
 * shown, so pages work from the whole graph. It's a few hundred rows; pages
 * are statically generated, so this runs once per page per revalidation.
 */
type Graph = {
  problems: Map<string, ProblemRow>;
  links: GraphLink[];
  efforts: Map<string, Effort>;
};

/** The newest official row per key, from rows sorted newest first. */
function newestBy<T, K>(rows: T[], key: (row: T) => K): Map<K, T> {
  const newest = new Map<K, T>();
  for (const row of rows) if (!newest.has(key(row))) newest.set(key(row), row);
  return newest;
}

async function loadGraph(db: Db): Promise<Graph> {
  const [problemRows, linkRows, priorityRows, effortRows] = await Promise.all([
    db.select().from(problems).where(ne(problems.status, "rejected")),
    db.select().from(links).where(ne(links.status, "rejected")),
    db.select().from(priorityScores).where(eq(priorityScores.status, "official")).orderBy(desc(priorityScores.createdAt)),
    db.select().from(effortEstimates).where(eq(effortEstimates.status, "official")).orderBy(desc(effortEstimates.createdAt)),
  ]);
  const byId = new Map(problemRows.map((p) => [p.id, p]));
  const priorities = newestBy(priorityRows, (r) => r.linkId);
  const efforts = newestBy(effortRows, (r) => r.problemId);
  return {
    problems: byId,
    links: linkRows
      .filter((l) => byId.has(l.parentId) && byId.has(l.childId))
      .map((l) => {
        const p = priorities.get(l.id);
        return { ...l, priority: p ? { score: p.score, justification: p.justification, sources: p.sources } : null };
      }),
    efforts: new Map(
      [...efforts].map(([id, e]) => [id, { usdPerYear: e.usdPerYear, people: e.people, year: e.year, justification: e.justification, sources: e.sources }]),
    ),
  };
}

/** Official links between official problems: the ones colours and comparisons are based on. */
function isOfficialLink(graph: Graph, link: GraphLink): boolean {
  return (
    link.status === "official" &&
    graph.problems.get(link.parentId)?.status === "official" &&
    graph.problems.get(link.childId)?.status === "official"
  );
}

/** Every problem below this one, at any depth, not counting the problem itself. */
function descendantIds(graph: Graph, id: string): Set<string> {
  const found = new Set<string>();
  const visit = (parentId: string) => {
    for (const link of graph.links) {
      if (link.parentId !== parentId || found.has(link.childId) || link.childId === id) continue;
      found.add(link.childId);
      visit(link.childId);
    }
  };
  visit(id);
  return found;
}

const stars = (link: GraphLink) => link.priority?.score ?? 0;

/** The colour a problem has in its own right: meta for meta problems (including the meta goal), else a goal's own colour. */
function ownColorKey(problem: Pick<ProblemRow, "slug" | "isGoal" | "isMeta">): ColorKey {
  if (problem.isMeta) return "meta";
  if (problem.isGoal) return problem.slug;
  return null;
}

/** A problem's own colour if it has one; otherwise the colour of its highest-starred official parent (ties by title). */
function colorKeyOf(graph: Graph, id: string, seen = new Set<string>()): ColorKey {
  const problem = graph.problems.get(id);
  if (!problem) return null;
  const own = ownColorKey(problem);
  if (own) return own;
  if (seen.has(id)) return null;
  const titleOf = (l: GraphLink) => graph.problems.get(l.parentId)?.title ?? "";
  const [top] = graph.links
    .filter((l) => l.childId === id && isOfficialLink(graph, l))
    .sort((a, b) => stars(b) - stars(a) || titleOf(a).localeCompare(titleOf(b)));
  return top ? colorKeyOf(graph, top.parentId, seen.add(id)) : null;
}

/** Which of a parent's official sub-problems are under-served, by child slug. */
function underServedUnder(graph: Graph, parentId: string): Map<string, UnderServed> {
  return underServedAmong(
    graph.links
      .filter((l) => l.parentId === parentId && isOfficialLink(graph, l))
      .flatMap((l) => {
        const child = graph.problems.get(l.childId);
        if (!child) return [];
        const effort = graph.efforts.get(l.childId);
        return [{ slug: child.slug, title: child.title, stars: l.priority?.score ?? null, effort: effort ?? null }];
      }),
  );
}

function toCard(row: ProblemRow, colorKey: ColorKey): ProblemCard {
  return { slug: row.slug, title: row.title, summary: row.summary, isGoal: row.isGoal, isMeta: row.isMeta, status: row.status, colorKey, magnitude: row.magnitude };
}

function toLinkedCard(graph: Graph, link: GraphLink, shown: ProblemRow, underServed: Map<string, UnderServed>): LinkedCard {
  return {
    ...toCard(shown, colorKeyOf(graph, shown.id)),
    priority: link.priority,
    linkStatus: link.status,
    effort: graph.efforts.get(shown.id) ?? null,
    underServed: underServed.get(graph.problems.get(link.childId)?.slug ?? "") ?? null,
  };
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

/**
 * Official top-level goals in alphabetical order, so the home page shows them unranked — except that the meta
 * goal, which people care about for what it helps with rather than for itself, comes last.
 */
export async function getGoals(db: Db): Promise<ProblemCard[]> {
  const rows = await db
    .select()
    .from(problems)
    .where(and(eq(problems.isGoal, true), eq(problems.status, "official")))
    .orderBy(asc(problems.isMeta), asc(problems.title));
  return rows.map((row) => toCard(row, ownColorKey(row)));
}

/** Organizations working on each of some problems, by problem id: official first, then by name; rejected ones left out. */
async function organizationsFor(db: Db, problemIds: string[]): Promise<Map<string, OrganizationWork[]>> {
  const byProblem = new Map<string, OrganizationWork[]>();
  if (problemIds.length === 0) return byProblem;
  const rows = await db
    .select({ organization: organizations, work: problemOrganizations })
    .from(problemOrganizations)
    .innerJoin(organizations, eq(organizations.id, problemOrganizations.organizationId))
    .where(
      and(
        inArray(problemOrganizations.problemId, problemIds),
        ne(problemOrganizations.status, "rejected"),
        ne(organizations.status, "rejected"),
      ),
    );
  for (const { organization, work } of rows) {
    const official = work.status === "official" && organization.status === "official";
    const entry: OrganizationWork = {
      slug: organization.slug,
      name: organization.name,
      kind: organization.kind,
      url: organization.url,
      summary: organization.summary,
      note: work.note,
      status: official ? "official" : "suggested",
    };
    byProblem.set(work.problemId, [...(byProblem.get(work.problemId) ?? []), entry]);
  }
  for (const list of byProblem.values())
    list.sort((a, b) => Number(b.status === "official") - Number(a.status === "official") || a.name.localeCompare(b.name));
  return byProblem;
}

/** A problem's outside analyses: official first, then by publisher and title; rejected ones left out. */
async function analysesFor(db: Db, problemId: string): Promise<ExternalAnalysis[]> {
  const rows = await db
    .select()
    .from(externalAnalyses)
    .where(and(eq(externalAnalyses.problemId, problemId), ne(externalAnalyses.status, "rejected")));
  return rows
    .map(({ title, url, publisher, note, status }) => ({ title, url, publisher, note, status }))
    .sort(
      (a, b) =>
        Number(b.status === "official") - Number(a.status === "official") ||
        a.publisher.localeCompare(b.publisher) ||
        a.title.localeCompare(b.title),
    );
}

export async function getProblemPage(db: Db, slug: string): Promise<ProblemPage | null> {
  const graph = await loadGraph(db);
  const row = [...graph.problems.values()].find((p) => p.slug === slug);
  if (!row) return null;

  const underMe = underServedUnder(graph, row.id);
  const childLinks = graph.links.filter((l) => l.parentId === row.id);
  const children = childLinks.flatMap((l) => {
    const child = graph.problems.get(l.childId);
    return child ? [toLinkedCard(graph, l, child, underMe)] : [];
  });
  const parents = graph.links
    .filter((l) => l.childId === row.id)
    .flatMap((l) => {
      const parent = graph.problems.get(l.parentId);
      return parent ? [toLinkedCard(graph, l, parent, underServedUnder(graph, parent.id))] : [];
    });
  const sortedChildren = children.sort(compareLinked);
  const childIdBySlug = new Map(childLinks.map((l) => [graph.problems.get(l.childId)?.slug, l.childId]));
  const childIds = new Set(childLinks.map((l) => l.childId));
  const deeperIds = [...descendantIds(graph, row.id)].filter((id) => !childIds.has(id));
  const [orgs, analyses] = await Promise.all([organizationsFor(db, [row.id, ...childIds, ...deeperIds]), analysesFor(db, row.id)]);

  return {
    problem: {
      ...toCard(row, colorKeyOf(graph, row.id)),
      description: row.description,
      priorityKey: row.priorityKey,
      effort: graph.efforts.get(row.id) ?? null,
    },
    parents: parents.sort(compareLinked),
    children: sortedChildren,
    organizations: orgs.get(row.id) ?? [],
    subProblemOrganizations: sortedChildren.flatMap((child) => {
      const list = orgs.get(childIdBySlug.get(child.slug) ?? "") ?? [];
      return list.length ? [{ problem: child, organizations: list }] : [];
    }),
    hasDeeperOrganizations: deeperIds.some((id) => orgs.has(id)),
    analyses,
  };
}

/** Every under-served (parent, sub-problem) pair in the graph, starkest gap first. */
export async function getUnderServed(db: Db): Promise<UnderServedEntry[]> {
  const graph = await loadGraph(db);
  const entries: UnderServedEntry[] = [];
  for (const parent of graph.problems.values()) {
    const flagged = underServedUnder(graph, parent.id);
    if (flagged.size === 0) continue;
    const parentCard = toCard(parent, colorKeyOf(graph, parent.id));
    for (const link of graph.links.filter((l) => l.parentId === parent.id)) {
      const child = graph.problems.get(link.childId);
      if (child && flagged.has(child.slug)) entries.push({ parent: parentCard, child: toLinkedCard(graph, link, child, flagged) });
    }
  }
  return entries.sort((a, b) => (b.child.underServed?.ratio ?? 0) - (a.child.underServed?.ratio ?? 0));
}

export async function getOrganizationPage(db: Db, slug: string): Promise<OrganizationPage | null> {
  const [org] = await db
    .select()
    .from(organizations)
    .where(and(eq(organizations.slug, slug), ne(organizations.status, "rejected")));
  if (!org) return null;
  const [graph, work] = await Promise.all([
    loadGraph(db),
    db
      .select()
      .from(problemOrganizations)
      .where(and(eq(problemOrganizations.organizationId, org.id), ne(problemOrganizations.status, "rejected"))),
  ]);
  const problemCards = work.flatMap((w) => {
    const problem = graph.problems.get(w.problemId);
    return problem ? [{ ...toCard(problem, colorKeyOf(graph, problem.id)), note: w.note }] : [];
  });
  return {
    organization: { slug: org.slug, name: org.name, kind: org.kind, url: org.url, summary: org.summary, status: org.status },
    problems: problemCards.sort((a, b) => a.title.localeCompare(b.title)),
  };
}

export async function getAllOrganizationSlugs(db: Db): Promise<string[]> {
  const rows = await db.select({ slug: organizations.slug }).from(organizations).where(ne(organizations.status, "rejected"));
  return rows.map((r) => r.slug);
}

export async function getAllSlugs(db: Db): Promise<string[]> {
  const rows = await db.select({ slug: problems.slug }).from(problems).where(ne(problems.status, "rejected"));
  return rows.map((r) => r.slug);
}

/** Everything the search box can find: every problem and organization that hasn't been rejected. */
export async function getSearchIndex(db: Db): Promise<SearchEntry[]> {
  const [graph, orgRows] = await Promise.all([
    loadGraph(db),
    db.select().from(organizations).where(ne(organizations.status, "rejected")),
  ]);
  const problemEntries = [...graph.problems.values()].map(
    (p): SearchEntry => ({ kind: "problem", slug: p.slug, title: p.title, summary: p.summary, href: `/p/${p.slug}`, colorKey: colorKeyOf(graph, p.id) }),
  );
  const orgEntries = orgRows.map(
    (o): SearchEntry => ({ kind: "organization", slug: o.slug, title: o.name, summary: o.summary, href: `/o/${o.slug}`, colorKey: null }),
  );
  return [...problemEntries, ...orgEntries];
}

/** Just enough about a problem to head another page about it (such as its discussion). */
export async function getProblemHeader(db: Db, slug: string): Promise<{ id: string; slug: string; title: string; colorKey: ColorKey } | null> {
  const graph = await loadGraph(db);
  const row = [...graph.problems.values()].find((p) => p.slug === slug && p.status !== "rejected");
  return row ? { id: row.id, slug: row.slug, title: row.title, colorKey: colorKeyOf(graph, row.id) } : null;
}
