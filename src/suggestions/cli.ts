import type { Db } from "@/src/db/client";
import type { NotifyReport } from "@/src/resolutions/notify";
import { listForReview, type ReviewFilter, type SuggestionForReview } from "./service";
import { OUTCOME_LABEL } from "@/src/resolutions/labels";

export const USAGE = `Review members' suggestions. See docs/reviewing-suggestions.md.

  pnpm suggestions list [--status open|resolved|all] [--json]
  pnpm suggestions notify [--send]    email members about new replies (run once the deploy is live;
                                      needs ADMIN_API_SECRET in .env)

Reply to a suggestion (or comment) in seed/resolutions.ts.`;

const FILTERS: ReviewFilter[] = ["open", "resolved", "all"];

/** The label for the suggestion's title, padded to line up with the other labels. */
const TITLE_LABEL: Record<SuggestionForReview["kind"], string> = { sub_problem: "Helps:  ", organization: "Org:    " };

export function formatSuggestion(s: SuggestionForReview): string {
  const flags = [s.moderation !== "visible" && `abuse check: ${s.moderation} (${s.moderationReason})`].filter(Boolean);
  const r = s.resolution;
  return [
    `${s.id}  ${s.createdAt.slice(0, 10)}  ${flags.length ? `[${flags.join("; ")}]` : ""}`.trimEnd(),
    `  On:     ${s.problem.title} (/p/${s.problem.slug})`,
    `  ${TITLE_LABEL[s.kind]}${s.title}${s.url ? `  <${s.url}>` : ""}`,
    ...s.body.split("\n").map((line, i) => `  ${i === 0 ? "Why:    " : "        "}${line}`),
    `  By:     ${s.author.name} <${s.author.email}>`,
    ...(r
      ? [
          `  Reply:  ${OUTCOME_LABEL[r.outcome]} — ${r.reply} (${r.emailed ? "member emailed" : "member not emailed yet"})`,
          ...r.links.map((l) => `          → ${l.title} (${l.href})`),
        ]
      : []),
  ].join("\n");
}

/**
 * Runs one `pnpm suggestions` command; returns the process exit code. `db`
 * is only opened by commands that read the database here; `notify` runs on
 * the live site.
 */
export async function runSuggestionsCommand(
  db: () => Promise<Db>,
  args: string[],
  print: (text: string) => void,
  notify: (send: boolean) => Promise<NotifyReport>,
): Promise<number> {
  const [command, ...rest] = args;
  if (command === "list") {
    const statusAt = rest.indexOf("--status");
    const wanted = statusAt >= 0 ? rest[statusAt + 1] : "open";
    const filter = FILTERS.find((f) => f === wanted);
    if (!filter) {
      print(`Unknown status "${wanted}".\n\n${USAGE}`);
      return 1;
    }
    const list = await listForReview(await db(), filter);
    if (rest.includes("--json")) print(JSON.stringify(list, null, 2));
    else print(list.length ? list.map(formatSuggestion).join("\n\n") : `No ${filter === "all" ? "" : `${filter} `}suggestions.`);
    return 0;
  }
  if (command === "notify") {
    const report = await notify(rest.includes("--send"));
    print(report.text);
    return report.ok ? 0 : 1;
  }
  print(USAGE);
  return command ? 1 : 0;
}
