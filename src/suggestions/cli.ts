import type { Db } from "@/src/db/client";
import type { SuggestionStatus } from "@/src/db/schema";
import { listForReview, reopenSuggestion, reviewSuggestion, type SuggestionForReview } from "./service";

export const USAGE = `Review members' suggestions. See docs/reviewing-suggestions.md.

  pnpm suggestions list [--status pending|approved|rejected|all] [--json]
  pnpm suggestions approve <id> [note]     it's been added to the map; note what it became
  pnpm suggestions reject <id> <note>      note why not
  pnpm suggestions reopen <id>             put it back in the queue`;

const STATUSES: SuggestionStatus[] = ["pending", "approved", "rejected"];

/** The label for the suggestion's title, padded to line up with the other labels. */
const TITLE_LABEL: Record<SuggestionForReview["kind"], string> = { sub_problem: "Helps:  ", organization: "Org:    " };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function formatSuggestion(s: SuggestionForReview): string {
  const flags = [s.status !== "pending" && s.status, s.moderation !== "visible" && `abuse check: ${s.moderation} (${s.moderationReason})`].filter(Boolean);
  return [
    `${s.id}  ${s.createdAt.slice(0, 10)}  ${flags.length ? `[${flags.join("; ")}]` : ""}`.trimEnd(),
    `  On:     ${s.problem.title} (/p/${s.problem.slug})`,
    `  ${TITLE_LABEL[s.kind]}${s.title}${s.url ? `  <${s.url}>` : ""}`,
    ...s.body.split("\n").map((line, i) => `  ${i === 0 ? "Why:    " : "        "}${line}`),
    `  By:     ${s.author.name} <${s.author.email}>`,
    ...(s.reviewNote ? [`  Note:   ${s.reviewNote}`] : []),
  ].join("\n");
}

/** Runs one `pnpm suggestions` command; returns the process exit code. */
export async function runSuggestionsCommand(db: Db, args: string[], print: (text: string) => void): Promise<number> {
  const [command, ...rest] = args;
  if (command === "list") {
    const json = rest.includes("--json");
    const statusAt = rest.indexOf("--status");
    const wanted = statusAt >= 0 ? rest[statusAt + 1] : "pending";
    const statuses = wanted === "all" ? STATUSES : STATUSES.filter((s) => s === wanted);
    if (statuses.length === 0) {
      print(`Unknown status "${wanted}".\n\n${USAGE}`);
      return 1;
    }
    const list = await listForReview(db, statuses);
    if (json) print(JSON.stringify(list, null, 2));
    else print(list.length ? list.map(formatSuggestion).join("\n\n") : `No ${wanted === "all" ? "" : `${wanted} `}suggestions.`);
    return 0;
  }
  if (command === "approve" || command === "reject" || command === "reopen") {
    const [id, ...noteWords] = rest;
    const note = noteWords.join(" ").trim();
    if (!id || (command === "reject" && !note)) {
      print(USAGE);
      return 1;
    }
    if (!UUID.test(id)) {
      print(`"${id}" isn't a suggestion id: copy one from \`pnpm suggestions list\`.`);
      return 1;
    }
    const found =
      command === "reopen" ? await reopenSuggestion(db, id) : await reviewSuggestion(db, id, command === "approve" ? "approved" : "rejected", note || null);
    print(found ? `${{ approve: "Approved", reject: "Rejected", reopen: "Reopened" }[command]} ${id}.` : `No suggestion ${id}.`);
    return found ? 0 : 1;
  }
  print(USAGE);
  return command ? 1 : 0;
}
