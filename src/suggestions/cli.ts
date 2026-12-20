import type { Db } from "@/src/db/client";
import { listForReview, type SuggestionForReview } from "./service";

export const USAGE = `Review members' suggestions. See docs/reviewing-suggestions.md.

  pnpm suggestions list [--json]`;

/** The label for the suggestion's title, padded to line up with the other labels. */
const TITLE_LABEL: Record<SuggestionForReview["kind"], string> = { sub_problem: "Helps:  ", organization: "Org:    " };

export function formatSuggestion(s: SuggestionForReview): string {
  const flags = [s.moderation !== "visible" && `abuse check: ${s.moderation} (${s.moderationReason})`].filter(Boolean);
  return [
    `${s.id}  ${s.createdAt.slice(0, 10)}  ${flags.length ? `[${flags.join("; ")}]` : ""}`.trimEnd(),
    `  On:     ${s.problem.title} (/p/${s.problem.slug})`,
    `  ${TITLE_LABEL[s.kind]}${s.title}${s.url ? `  <${s.url}>` : ""}`,
    ...s.body.split("\n").map((line, i) => `  ${i === 0 ? "Why:    " : "        "}${line}`),
    `  By:     ${s.author.name} <${s.author.email}>`,
  ].join("\n");
}

/** Runs one `pnpm suggestions` command; returns the process exit code. */
export async function runSuggestionsCommand(db: Db, args: string[], print: (text: string) => void): Promise<number> {
  const [command, ...rest] = args;
  if (command === "list") {
    const list = await listForReview(db);
    if (rest.includes("--json")) print(JSON.stringify(list, null, 2));
    else print(list.length ? list.map(formatSuggestion).join("\n\n") : "No suggestions.");
    return 0;
  }
  print(USAGE);
  return command ? 1 : 0;
}
