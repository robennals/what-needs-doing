import { eq, inArray } from "drizzle-orm";
import type { Db } from "@/src/db/client";
import { comments, resolutions, suggestions } from "@/src/db/schema";
import type { SeedResolution } from "./resolutions";

/**
 * What syncing `seed/resolutions.ts` to the database would do, as readable
 * lines. `published` lists replies an earlier deploy synced, which this one
 * makes visible everywhere.
 */
export type ResolutionPlan = { added: string[]; changed: string[]; removed: string[]; published: string[]; blocked: string[] };

type Row = typeof resolutions.$inferSelect;

const target = (r: { suggestion?: string; comment?: string }) =>
  r.suggestion ? { kind: "suggestion" as const, id: r.suggestion } : { kind: "comment" as const, id: r.comment! };
const rowKey = (row: Row) => (row.suggestionId ? `suggestion ${row.suggestionId}` : `comment ${row.commentId}`);
const seedKey = (r: SeedResolution) => `${target(r).kind} ${target(r).id}`;

function fields(r: SeedResolution) {
  return { outcome: r.outcome, reply: r.reply, links: r.links ?? [] };
}

/** Which of outcome, reply and links differ between the database and the seed file. */
function changedFields(row: Row, r: SeedResolution): string[] {
  const want = fields(r);
  return (["outcome", "reply", "links"] as const).filter((k) => JSON.stringify(row[k]) !== JSON.stringify(want[k]));
}

async function existingIds(db: Db, list: SeedResolution[], kind: "suggestion" | "comment"): Promise<Set<string>> {
  const ids = list.map(target).filter((t) => t.kind === kind).map((t) => t.id);
  if (!ids.length) return new Set();
  const table = kind === "suggestion" ? suggestions : comments;
  const rows = await db.select({ id: table.id }).from(table).where(inArray(table.id, ids));
  return new Set(rows.map((r) => r.id));
}

/**
 * Rows an earlier deploy synced that aren't published yet. That deploy has
 * gone live (or, if its build failed, this one carries the same replies), so
 * this one publishes them. A sync run by hand has no deployment of its own, so
 * it publishes every row that's waiting.
 */
function waitingToPublish(rows: Iterable<Row>, deploymentId: string | null): Row[] {
  return [...rows].filter((row) => !row.publishedAt && (deploymentId === null || row.deploymentId !== deploymentId));
}

/** Work out how to make the database's resolutions match the seed file, without writing anything. */
export async function planResolutionSync(db: Db, list: SeedResolution[], deploymentId: string | null = null): Promise<ResolutionPlan> {
  const plan: ResolutionPlan = { added: [], changed: [], removed: [], published: [], blocked: [] };
  const known = { suggestion: await existingIds(db, list, "suggestion"), comment: await existingIds(db, list, "comment") };
  const rows = new Map((await db.select().from(resolutions)).map((row) => [rowKey(row), row]));
  for (const r of list) {
    const key = seedKey(r);
    const { kind, id } = target(r);
    if (!known[kind].has(id)) {
      plan.blocked.push(`resolution for ${key}: the database has no such ${kind}. Check the id with \`pnpm suggestions list\`.`);
      continue;
    }
    const row = rows.get(key);
    if (!row) plan.added.push(`resolution for ${key}`);
    else {
      const changed = changedFields(row, r);
      if (changed.length) plan.changed.push(`resolution for ${key}: ${changed.join(", ")}`);
    }
  }
  const wanted = new Set(list.map(seedKey));
  for (const key of rows.keys()) if (!wanted.has(key)) plan.removed.push(`resolution for ${key}`);
  for (const row of waitingToPublish(rows.values(), deploymentId)) if (wanted.has(rowKey(row))) plan.published.push(`resolution for ${rowKey(row)}`);
  return plan;
}

/**
 * Make the database's resolutions match `seed/resolutions.ts`, then publish
 * every resolution an earlier deployment synced: that deployment has gone
 * live (or, if its build failed, this one carries the same resolutions).
 * New ones stay unpublished, shown only by `deploymentId`'s own pages, until
 * the next production sync. Changing a reply keeps when it was resolved and
 * emailed, so the member isn't emailed again. Refuses, before writing
 * anything, if an id isn't in the database.
 */
export async function syncResolutions(db: Db, list: SeedResolution[], deploymentId: string | null, now = new Date()): Promise<ResolutionPlan> {
  const plan = await planResolutionSync(db, list, deploymentId);
  if (plan.blocked.length) throw new Error(`Resolution sync refused:\n${plan.blocked.map((b) => `- ${b}`).join("\n")}`);
  const rows = new Map((await db.select().from(resolutions)).map((row) => [rowKey(row), row]));
  const toPublish = waitingToPublish(rows.values(), deploymentId).map((row) => row.id);

  for (const r of list) {
    const row = rows.get(seedKey(r));
    if (!row) {
      const { kind, id } = target(r);
      await db.insert(resolutions).values({
        ...fields(r),
        ...(kind === "suggestion" ? { suggestionId: id } : { commentId: id }),
        deploymentId,
        resolvedAt: now,
      });
    } else if (changedFields(row, r).length) {
      await db.update(resolutions).set(fields(r)).where(eq(resolutions.id, row.id));
    }
  }
  const wanted = new Set(list.map(seedKey));
  const gone = [...rows].filter(([key]) => !wanted.has(key)).map(([, row]) => row.id);
  if (gone.length) await db.delete(resolutions).where(inArray(resolutions.id, gone));

  if (toPublish.length) await db.update(resolutions).set({ publishedAt: now }).where(inArray(resolutions.id, toPublish));
  return plan;
}
