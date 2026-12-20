import { and, eq, inArray, isNotNull, or, type SQL } from "drizzle-orm";
import type { Db } from "@/src/db/client";
import { organizations, problems, resolutions, type ResolutionLink, type ResolutionOutcome } from "@/src/db/schema";

/** The editors' reply to a suggestion or comment, as pages show it. */
export type ResolutionView = {
  outcome: ResolutionOutcome;
  reply: string;
  resolvedAt: string;
  /** The pages it points to, by their current title; links to pages since removed are left out. */
  links: { href: string; title: string }[];
};

/** Which suggestions or comments to look up resolutions for. */
export type ResolutionTargets = { suggestionIds?: string[]; commentIds?: string[] };

/**
 * Whether a resolution is live for this deployment: published (an earlier
 * deployment carried it), or synced by this very deployment's build. The
 * sync writes resolutions while the previous deployment still serves, so
 * this keeps that one from showing a reply before its pages exist.
 */
export function isLive(deploymentId: string | null = process.env.VERCEL_DEPLOYMENT_ID ?? null): SQL {
  const published = isNotNull(resolutions.publishedAt);
  return deploymentId ? or(published, eq(resolutions.deploymentId, deploymentId))! : published;
}

/** Live resolutions for these suggestions and comments, keyed by suggestion or comment id. */
export async function liveResolutions(
  db: Db,
  targets: ResolutionTargets,
  deploymentId: string | null = process.env.VERCEL_DEPLOYMENT_ID ?? null,
): Promise<Map<string, ResolutionView>> {
  const found = await load(db, targets, isLive(deploymentId));
  return new Map([...found].map(([id, { emailed: _, ...view }]) => [id, view]));
}

/** A resolution as the command line shows it: whether the member has been emailed about it yet. */
export type ReviewResolution = ResolutionView & { emailed: boolean };

/** Every resolution for these suggestions and comments, live or not: for the command line. */
export function allResolutions(db: Db, targets: ResolutionTargets): Promise<Map<string, ReviewResolution>> {
  return load(db, targets, undefined);
}

async function load(db: Db, { suggestionIds = [], commentIds = [] }: ResolutionTargets, live: SQL | undefined): Promise<Map<string, ReviewResolution>> {
  const which = [
    ...(suggestionIds.length ? [inArray(resolutions.suggestionId, suggestionIds)] : []),
    ...(commentIds.length ? [inArray(resolutions.commentId, commentIds)] : []),
  ];
  if (!which.length) return new Map();
  const rows = await db
    .select()
    .from(resolutions)
    .where(and(or(...which), live));
  const titles = await pageTitles(db, rows.flatMap((r) => r.links));
  return new Map(rows.map((row) => [(row.suggestionId ?? row.commentId)!, { ...viewOf(row, titles), emailed: row.emailedAt !== null }]));
}

/** A resolution row as pages show it, given the linked pages' titles. */
export function viewOf(row: typeof resolutions.$inferSelect, titles: Map<string, { href: string; title: string }>): ResolutionView {
  return {
    outcome: row.outcome,
    reply: row.reply,
    resolvedAt: row.resolvedAt.toISOString(),
    links: row.links.flatMap((link) => {
      const page = titles.get(pageKey(link));
      return page ? [page] : [];
    }),
  };
}

const pageKey = (link: ResolutionLink) => `${link.kind}:${link.slug}`;

/** Each linked page's address and current title. */
export async function pageTitles(db: Db, links: ResolutionLink[]): Promise<Map<string, { href: string; title: string }>> {
  const slugs = (kind: ResolutionLink["kind"]) => [...new Set(links.filter((l) => l.kind === kind).map((l) => l.slug))];
  const problemSlugs = slugs("problem");
  const orgSlugs = slugs("organization");
  const found = new Map<string, { href: string; title: string }>();
  if (problemSlugs.length)
    for (const p of await db.select({ slug: problems.slug, title: problems.title }).from(problems).where(inArray(problems.slug, problemSlugs)))
      found.set(pageKey({ kind: "problem", slug: p.slug }), { href: `/p/${p.slug}`, title: p.title });
  if (orgSlugs.length)
    for (const o of await db.select({ slug: organizations.slug, name: organizations.name }).from(organizations).where(inArray(organizations.slug, orgSlugs)))
      found.set(pageKey({ kind: "organization", slug: o.slug }), { href: `/o/${o.slug}`, title: o.name });
  return found;
}
