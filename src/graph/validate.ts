import type { Magnitude, OrganizationKind, PriorityKey, Source } from "@/src/db/schema";

export type SeedScore = { score: number; justification: string; sources: Source[] };

export type SeedProblem = {
  slug: string;
  title: string;
  summary: string;
  description: string;
  isGoal?: boolean;
  isMeta?: boolean;
  priorityKey?: PriorityKey;
  magnitude?: Magnitude;
};

export type SeedLink = { parent: string; child: string; priority: SeedScore };

export type SeedOrganization = { slug: string; name: string; kind: OrganizationKind; url: string; summary: string };

/** An organization doing substantial work on a problem, and what it does there. */
export type SeedWork = { problem: string; organization: string; note: string };

/** Roughly how much money (US$ a year) and how many full-time people currently go into a problem. */
export type SeedEffort = {
  problem: string;
  usdPerYear?: number;
  people?: number;
  year: number;
  justification: string;
  sources: Source[];
};

/** Someone else's analysis of a problem, and what it covers that we don't. */
export type SeedAnalysis = { problem: string; publisher: string; title: string; url: string; note: string };

export type SeedGraph = {
  problems: SeedProblem[];
  links: SeedLink[];
  organizations: SeedOrganization[];
  work: SeedWork[];
  efforts: SeedEffort[];
  analyses: SeedAnalysis[];
};

const isValidScore = (n: number) => Number.isInteger(n) && n >= 1 && n <= 5;

function findCycle(graph: SeedGraph): string[] | null {
  const children = new Map<string, string[]>();
  for (const l of graph.links) children.set(l.parent, [...(children.get(l.parent) ?? []), l.child]);
  const state = new Map<string, "visiting" | "done">();
  const visit = (slug: string, path: string[]): string[] | null => {
    if (state.get(slug) === "done") return null;
    if (state.get(slug) === "visiting") return [...path.slice(path.indexOf(slug)), slug];
    state.set(slug, "visiting");
    for (const c of children.get(slug) ?? []) {
      const cycle = visit(c, [...path, slug]);
      if (cycle) return cycle;
    }
    state.set(slug, "done");
    return null;
  };
  for (const slug of children.keys()) {
    const cycle = visit(slug, []);
    if (cycle) return cycle;
  }
  return null;
}

/** Every problem with the seed graph, as human-readable messages. Empty means valid. */
export function validateGraph(graph: SeedGraph): string[] {
  const errors: string[] = [];
  const slugs = new Set<string>();
  for (const p of graph.problems) {
    if (slugs.has(p.slug)) errors.push(`duplicate slug "${p.slug}"`);
    slugs.add(p.slug);
  }
  for (const l of graph.links) {
    const name = `link ${l.parent} → ${l.child}`;
    for (const end of [l.parent, l.child]) if (!slugs.has(end)) errors.push(`${name}: unknown problem "${end}"`);
    if (!isValidScore(l.priority.score)) errors.push(`${name}: priority ${l.priority.score} is not a whole number 1–5`);
  }
  const orgs = new Set<string>();
  for (const o of graph.organizations) {
    if (orgs.has(o.slug)) errors.push(`duplicate organization "${o.slug}"`);
    orgs.add(o.slug);
  }
  const workPairs = new Set<string>();
  for (const w of graph.work) {
    const name = `work ${w.organization} → ${w.problem}`;
    if (!slugs.has(w.problem)) errors.push(`${name}: unknown problem "${w.problem}"`);
    if (!orgs.has(w.organization)) errors.push(`${name}: unknown organization "${w.organization}"`);
    if (workPairs.has(name)) errors.push(`duplicate ${name}`);
    workPairs.add(name);
  }
  const estimated = new Set<string>();
  for (const e of graph.efforts) {
    const name = `effort for ${e.problem}`;
    if (!slugs.has(e.problem)) errors.push(`${name}: unknown problem "${e.problem}"`);
    const figures = [e.usdPerYear, e.people].filter((n) => n !== undefined);
    if (figures.length === 0) errors.push(`${name}: needs money or people`);
    if (figures.some((n) => n <= 0)) errors.push(`${name}: figures must be positive`);
    if (estimated.has(e.problem)) errors.push(`${name}: more than one estimate`);
    estimated.add(e.problem);
  }
  const analysed = new Set<string>();
  for (const a of graph.analyses) {
    const name = `analysis ${a.url} → ${a.problem}`;
    if (!slugs.has(a.problem)) errors.push(`${name}: unknown problem "${a.problem}"`);
    if (analysed.has(name)) errors.push(`duplicate ${name}`);
    analysed.add(name);
  }
  const cycle = findCycle(graph);
  if (cycle) errors.push(`cycle: ${cycle.join(" → ")}`);
  return errors;
}
