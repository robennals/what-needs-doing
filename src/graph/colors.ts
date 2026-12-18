import type { SeedGraph } from "./validate";

/** Which colour a problem is drawn in: a goal's slug, "meta", or null for none. */
export type ColorKey = string | null;

/** The colour a problem has in its own right: meta for meta problems (including the meta goal), else a goal's own colour. */
function ownColorKey(problem: { slug: string; isGoal?: boolean; isMeta?: boolean }): ColorKey {
  if (problem.isMeta) return "meta";
  if (problem.isGoal) return problem.slug;
  return null;
}

/**
 * Every problem's colour, by slug: its own colour if it has one, otherwise the
 * colour of its highest-starred parent (ties by the parent's title). Worked
 * out from the seed files, which hold all official content, and stored on
 * each problem so a page never needs the rest of the graph to colour a card.
 */
export function colorKeys(graph: Pick<SeedGraph, "problems" | "links">): Map<string, ColorKey> {
  const bySlug = new Map(graph.problems.map((p) => [p.slug, p]));
  const parentLinks = new Map<string, SeedGraph["links"]>();
  for (const l of graph.links) parentLinks.set(l.child, [...(parentLinks.get(l.child) ?? []), l]);
  const titleOf = (slug: string) => bySlug.get(slug)?.title ?? "";

  const result = new Map<string, ColorKey>();
  const colorOf = (slug: string, seen: Set<string>): ColorKey => {
    const known = result.get(slug);
    if (known !== undefined) return known;
    const problem = bySlug.get(slug);
    if (!problem) return null;
    const own = ownColorKey(problem);
    if (own || seen.has(slug)) return own;
    const [top] = [...(parentLinks.get(slug) ?? [])].sort(
      (a, b) => b.priority.score - a.priority.score || titleOf(a.parent).localeCompare(titleOf(b.parent)),
    );
    const color = top ? colorOf(top.parent, seen.add(slug)) : null;
    result.set(slug, color);
    return color;
  };
  for (const p of graph.problems) result.set(p.slug, colorOf(p.slug, new Set()));
  return result;
}
