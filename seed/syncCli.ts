import { pathToFileURL } from "node:url";
import { getDb, type Db } from "@/src/db/client";
import type { SeedGraph } from "@/src/graph/validate";
import { seedGraph } from "./graph";
import { renames as seedRenames } from "./renames";
import { describePlan, isEmptyPlan, planSync, syncContent, type Renames } from "./sync";

/**
 * Print what syncing the database to the seed files would change, and make the
 * changes only when `apply` is set. Throws if the sync refuses.
 */
export async function runContentSync(
  db: Db,
  apply: boolean,
  log: (line: string) => void = console.log,
  graph: SeedGraph = seedGraph,
  renames: Renames = seedRenames,
): Promise<void> {
  const plan = await planSync(db, graph, renames);
  log(describePlan(plan));
  if (plan.blocked.length) throw new Error("Content sync refused: see above.");
  if (isEmptyPlan(plan)) return;
  if (!apply) {
    log("\nNothing changed. Re-run with --yes to apply.");
    return;
  }
  await syncContent(db, graph, renames);
  log("\nApplied.");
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
