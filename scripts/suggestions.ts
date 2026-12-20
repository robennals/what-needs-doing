import { getDb } from "@/src/db/client";
import { LIVE_SITE, remoteNotify } from "@/src/resolutions/remoteNotify";
import { runSuggestionsCommand } from "@/src/suggestions/cli";

/**
 * `pnpm suggestions …`: review members' suggestions in the real database,
 * and ask the live site to email members about replies. Reads .env. See
 * docs/reviewing-suggestions.md.
 */
async function db() {
  if (!process.env.DATABASE_URL) {
    console.error("Set DATABASE_URL to the Neon database to review its suggestions. (Local mode's in-memory database lives inside the dev server.)");
    process.exit(1);
  }
  return getDb();
}

process.exitCode = await runSuggestionsCommand(db, process.argv.slice(2), (text) => console.log(text), (send) =>
  remoteNotify({ siteUrl: process.env.SITE_URL ?? LIVE_SITE, secret: process.env.ADMIN_API_SECRET, send }),
);
