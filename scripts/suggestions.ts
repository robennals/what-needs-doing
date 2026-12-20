import { siteUrl } from "@/src/auth/auth";
import { getDb } from "@/src/db/client";
import { sendEmail } from "@/src/email/send";
import { runSuggestionsCommand } from "@/src/suggestions/cli";

/** `pnpm suggestions …`: review members' suggestions in the real database. See docs/reviewing-suggestions.md. */
if (!process.env.DATABASE_URL) {
  console.error("Set DATABASE_URL to the Neon database to review its suggestions. (Local mode's in-memory database lives inside the dev server.)");
  process.exit(1);
}
process.exitCode = await runSuggestionsCommand(await getDb(), process.argv.slice(2), (text) => console.log(text), {
  baseUrl: siteUrl(),
  send: sendEmail,
});
