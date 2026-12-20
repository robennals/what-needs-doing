import { pathToFileURL } from "node:url";
import { getDb, type Db } from "@/src/db/client";
import type { SeedGraph } from "@/src/graph/validate";
import { seedGraph } from "./graph";
import { renames as seedRenames } from "./renames";
import { resolutions as seedResolutions, type SeedResolution } from "./resolutions";
import { describePlan, isEmptyPlan, planSync, syncContent, type Renames, type SyncPlan } from "./sync";
import { planResolutionSync, syncResolutions, type ResolutionPlan } from "./syncResolutions";

/** The seed file's replies to members, and the Vercel deployment whose build is syncing them (null when run by hand). */
export type ResolutionInput = { resolutions?: SeedResolution[]; deploymentId?: string | null };

/**
 * Print what syncing the database to the seed files (content and replies to
 * members) would change, and make the changes only when `apply` is set.
 * Throws, before writing anything, if either sync refuses.
 */
export async function runContentSync(
  db: Db,
  apply: boolean,
  log: (line: string) => void = console.log,
  graph: SeedGraph = seedGraph,
  renames: Renames = seedRenames,
  { resolutions = seedResolutions, deploymentId = process.env.VERCEL_DEPLOYMENT_ID ?? null }: ResolutionInput = {},
): Promise<void> {
  const plan = await planSync(db, graph, renames);
  const replies = await planResolutionSync(db, resolutions, deploymentId);
  const hasReplies = Object.values(replies).some((lines) => lines.length > 0);
  log(hasReplies ? describeWithReplies(plan, replies) : describePlan(plan));
  if (plan.blocked.length || replies.blocked.length) throw new Error("Content sync refused: see above.");
  if (isEmptyPlan(plan) && !hasReplies) return;
  if (!apply) {
    log("\nNothing changed. Re-run with --yes to apply.");
    return;
  }
  await syncContent(db, graph, renames);
  await syncResolutions(db, resolutions, deploymentId);
  log("\nApplied.");
}

/** The content plan with the replies' lines added, for printing. */
function describeWithReplies(plan: SyncPlan, replies: ResolutionPlan): string {
  const merged: SyncPlan = {
    ...plan,
    added: [...plan.added, ...replies.added],
    changed: [...plan.changed, ...replies.changed],
    removed: [...plan.removed, ...replies.removed],
    blocked: [...plan.blocked, ...replies.blocked],
  };
  const publish = replies.published.length ? [`Publish (${replies.published.length}):`, ...replies.published.map((l) => `  ${l}`)].join("\n") : "";
  return [isEmptyPlan(merged) ? "" : describePlan(merged), publish].filter(Boolean).join("\n");
}

/** The database at DATABASE_URL, which this command needs to be told explicitly. */
export async function syncTarget(): Promise<Db> {
  if (!process.env.DATABASE_URL) {
    throw new Error("Set DATABASE_URL to the database to sync. (Without it the app loads the seed files into memory itself.)");
  }
  return getDb();
}

/**
 * `pnpm content:sync` shows what it would change in the database at
 * DATABASE_URL to match the seed files; `pnpm content:sync --yes` makes the
 * changes. Production builds run it with --yes (see deployBuild.ts).
 */
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  syncTarget()
    .then((db) => runContentSync(db, process.argv.includes("--yes")))
    .catch((e: unknown) => {
      console.error(e instanceof Error ? e.message : e);
      process.exit(1);
    });
}
