import type { PriorityKey, Source } from "@/src/db/schema";

export type SeedScore = { score: number; justification: string; sources: Source[] };

export type SeedProblem = {
  slug: string;
  title: string;
  summary: string;
  description: string;
  isGoal?: boolean;
  isMeta?: boolean;
  severity?: SeedScore;
  priorityKey?: PriorityKey;
};

export type SeedLink = { parent: string; child: string; priority: SeedScore };

export type SeedGraph = { problems: SeedProblem[]; links: SeedLink[] };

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
    if (p.severity && !isValidScore(p.severity.score))
      errors.push(`problem ${p.slug}: severity ${p.severity.score} is not a whole number 1–5`);
  }
  for (const l of graph.links) {
    const name = `link ${l.parent} → ${l.child}`;
    for (const end of [l.parent, l.child]) if (!slugs.has(end)) errors.push(`${name}: unknown problem "${end}"`);
    if (!isValidScore(l.priority.score)) errors.push(`${name}: priority ${l.priority.score} is not a whole number 1–5`);
  }
  const cycle = findCycle(graph);
  if (cycle) errors.push(`cycle: ${cycle.join(" → ")}`);
  return errors;
}
