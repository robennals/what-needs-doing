import type { Magnitude, Source } from "@/src/db/schema";
import type {
  SeedAnalysis,
  SeedEffort,
  SeedGraph,
  SeedLink,
  SeedOrganization,
  SeedProblem,
  SeedScore,
  SeedWork,
} from "@/src/graph/validate";

/** Shorthands for writing seed areas compactly. */

export const src = (title: string, url: string): Source => ({ title, url });

export const score = (n: number, justification: string, ...sources: Source[]): SeedScore => ({ score: n, justification, sources });

/** How big a problem is, in one line: `magnitude("~600,000 deaths a year", L.whoMalaria)`. */
export const magnitude = (text: string, source?: Source): Magnitude => (source ? { text, source } : { text });

export const goal = (slug: string, title: string, summary: string, description: string, extra: Partial<SeedProblem> = {}): SeedProblem => ({
  slug, title, summary, description, isGoal: true, ...extra,
});

export const problem = (slug: string, title: string, summary: string, description: string, extra: Partial<SeedProblem> = {}): SeedProblem => ({
  slug, title, summary, description, ...extra,
});

export const link = (parent: string, child: string, priority: SeedScore): SeedLink => ({ parent, child, priority });

const org =
  (kind: SeedOrganization["kind"]) =>
  (slug: string, name: string, url: string, summary: string): SeedOrganization => ({ slug, name, kind, url, summary });

/** An organization, by kind: see `organizationKind` in the schema for which is which. */
export const nonprofit = org("nonprofit");
export const forProfit = org("for_profit");
export const funder = org("funder");
export const government = org("government");

/** The organizations working on one problem: `works("ai-safety", ["redwood", "Runs alignment experiments."], ...)`. */
export const works = (problem: string, ...entries: [organization: string, note: string][]): SeedWork[] =>
  entries.map(([organization, note]) => ({ problem, organization, note }));

/** Current effort on a problem: `effort("ai-safety", { usdPerYear: 2e8, people: 1000, year: 2024 }, "What was counted…", S.x)`. */
export const effort = (
  problem: string,
  figures: { usdPerYear?: number; people?: number; year: number },
  justification: string,
  ...sources: Source[]
): SeedEffort => ({ problem, ...figures, justification, sources });

/** Someone else's analysis of a problem: `analysis("ai-safety", "80,000 Hours", "Title", "https://…", "What it covers.")`. */
export const analysis = (problem: string, publisher: string, title: string, url: string, note: string): SeedAnalysis => ({
  problem, publisher, title, url, note,
});

/** Concatenate area files into one graph. */
export function mergeAreas(areas: SeedGraph[]): SeedGraph {
  return {
    problems: areas.flatMap((a) => a.problems),
    links: areas.flatMap((a) => a.links),
    organizations: areas.flatMap((a) => a.organizations),
    work: areas.flatMap((a) => a.work),
    efforts: areas.flatMap((a) => a.efforts),
    analyses: areas.flatMap((a) => a.analyses),
  };
}

/** Every distinct URL in a graph: link, effort and magnitude sources, organization websites and outside analyses. */
export function seedUrls(graph: SeedGraph): string[] {
  const urls = [
    ...graph.links.flatMap((l) => l.priority.sources.map((s) => s.url)),
    ...graph.efforts.flatMap((e) => e.sources.map((s) => s.url)),
    ...graph.problems.flatMap((p) => (p.magnitude?.source ? [p.magnitude.source.url] : [])),
    ...graph.organizations.map((o) => o.url),
    ...graph.analyses.map((a) => a.url),
  ];
  return [...new Set(urls)].sort();
}
