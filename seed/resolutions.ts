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
    if (!id || (r.suggestion && r.comment)) {
      errors.push(`resolution "${r.reply.slice(0, 40)}": give exactly one of suggestion or comment`);
      continue;
    }
    const name = `resolution for ${r.suggestion ? "suggestion" : "comment"} ${id}`;
    if (!UUID.test(id)) errors.push(`${name}: not an id from the database`);
    if (seen.has(id)) errors.push(`${name}: listed twice`);
    seen.add(id);
    if (!r.reply.trim()) errors.push(`${name}: empty reply`);
    for (const link of r.links ?? []) {
      const known = link.kind === "problem" ? problems : organizations;
      if (!known.has(link.slug)) errors.push(`${name}: links to ${link.kind} "${link.slug}", which isn't in the seed files`);
    }
  }
  return errors;
}

export const resolutions: SeedResolution[] = [
  resolution({
    suggestion: "7433ed11-c902-4c12-be30-b2c8fd9ee799", // ilse: "Reduce the profit incentive for war"
    outcome: "added",
    reply:
      "Thank you. We've added this as a sub-problem focused on the arms trade itself: stopping weapons and ammunition reaching the parties to wars, including enforcement of the Arms Trade Treaty and diversion to people they were never sold to. We've left out lobbying and campaign finance, which are national political questions the map can't settle neutrally.",
    links: [problemLink("cut-the-flow-of-weapons-to-wars")],
  }),
  resolution({
    suggestion: "730cd15c-1221-4c08-9e6c-e5b63db4620e", // ilse: "Address the political economy that sustains war and violence"
    outcome: "added",
    reply:
      "Thank you. We've added this as a sub-problem on the money armed groups make from minerals, gems and other resources, and on supply-chain rules like conflict-minerals laws, including the evidence that some have backfired. We left out foreign bases and security assistance, which are too contested for the map to take a position on.",
    links: [problemLink("cut-off-war-financing")],
  }),
  resolution({
    suggestion: "39b1287a-344c-416e-9f5d-de02322aa972", // ilse: "Enforce international law on all states"
    outcome: "not_added",
    reply:
      "Thank you for this. We haven't added it. The map tries to stay neutral on disputed political questions, and this suggestion depends on some: whether particular courts' rulings should be treated as authoritative, and which states should be held to account for particular wars. We can't settle those in the map's own voice. Part of what you describe is now covered by the new sub-problem on the arms trade, and fair, consistent rule of law is part of strengthening institutions and governance.",
    links: [problemLink("cut-the-flow-of-weapons-to-wars"), problemLink("strengthen-institutions-and-governance")],
  }),
  resolution({
    comment: "899fce21-56bf-4429-959a-89b040dfdce5", // Silas S. Brown, on Expand opportunity: where would disability access fit?
    outcome: "added",
    reply:
      "Yes, this is the right place, and the map didn't cover it. We've added it as a sub-problem of Expand opportunity: removing the barriers in buildings, transport, technology and work, and getting assistive products to the people who need them.",
    links: [problemLink("accessible-world")],
  }),
];
