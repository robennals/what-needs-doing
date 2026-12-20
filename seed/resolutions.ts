import type { ResolutionLink, ResolutionOutcome } from "@/src/db/schema";
import type { SeedGraph } from "@/src/graph/validate";

/**
 * The editors' public reply to a member's suggestion, or to a comment that
 * amounted to one. Name it by its id in the production database (from
 * `pnpm suggestions list`); the deploy's content sync copies it to the
 * database, and `pnpm suggestions notify` emails the member once it's live.
 * See docs/reviewing-suggestions.md.
 */
export type SeedResolution = {
  suggestion?: string;
  comment?: string;
  outcome: ResolutionOutcome;
  /** Plain text, written to the member, in the map's neutral voice. Shown publicly. */
  reply: string;
  /** Pages the reply points to, shown under it. */
  links?: ResolutionLink[];
};

export const resolution = (r: SeedResolution): SeedResolution => r;
export const problemLink = (slug: string): ResolutionLink => ({ kind: "problem", slug });
export const orgLink = (slug: string): ResolutionLink => ({ kind: "organization", slug });

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** What's wrong with these resolutions, one line per problem; empty if nothing. */
export function validateResolutions(list: SeedResolution[], graph: SeedGraph): string[] {
  const errors: string[] = [];
  const problems = new Set(graph.problems.map((p) => p.slug));
  const organizations = new Set(graph.organizations.map((o) => o.slug));
  const seen = new Set<string>();
  for (const r of list) {
    const id = r.suggestion ?? r.comment;
    const name = `resolution for ${r.suggestion ? "suggestion" : "comment"} ${id}`;
    if (!r.suggestion === !r.comment) {
      errors.push(`resolution "${r.reply.slice(0, 40)}": give exactly one of suggestion or comment`);
      continue;
    }
    if (!UUID.test(id!)) errors.push(`${name}: not an id from the database`);
    if (seen.has(id!)) errors.push(`${name}: listed twice`);
    seen.add(id!);
    if (!r.reply.trim()) errors.push(`${name}: empty reply`);
    for (const link of r.links ?? []) {
      const known = link.kind === "problem" ? problems : organizations;
      if (!known.has(link.slug)) errors.push(`${name}: links to ${link.kind} "${link.slug}", which isn't in the seed files`);
    }
  }
  return errors;
}

export const resolutions: SeedResolution[] = [];
