import type { Db } from "@/src/db/client";
import type { EmailMessage } from "@/src/email/send";
import { byMember, pendingNotices, sendNotices, type PendingNotice } from "@/src/resolutions/notify";
import { listForReview, type ReviewFilter, type SuggestionForReview } from "./service";
import { OUTCOME_LABEL } from "@/src/resolutions/labels";

export const USAGE = `Review members' suggestions. See docs/reviewing-suggestions.md.

  pnpm suggestions list [--status open|resolved|all] [--json]
  pnpm suggestions notify [--send]    email members about new replies (run once the deploy is live)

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

/** "1 member", "2 members". */
const count = (n: number) => `${n} ${n === 1 ? "member" : "members"}`;

/** What `notify` needs to send email: the site's address for links, and the sender. */
export type NotifyOptions = { baseUrl: string; send: (message: EmailMessage) => Promise<void> };

/** Runs one `pnpm suggestions` command; returns the process exit code. */
export async function runSuggestionsCommand(db: Db, args: string[], print: (text: string) => void, notify?: NotifyOptions): Promise<number> {
  const [command, ...rest] = args;
  if (command === "list") {
    const statusAt = rest.indexOf("--status");
    const wanted = statusAt >= 0 ? rest[statusAt + 1] : "open";
    const filter = FILTERS.find((f) => f === wanted);
    if (!filter) {
      print(`Unknown status "${wanted}".\n\n${USAGE}`);
      return 1;
    }
    const list = await listForReview(db, filter);
    if (rest.includes("--json")) print(JSON.stringify(list, null, 2));
    else print(list.length ? list.map(formatSuggestion).join("\n\n") : `No ${filter === "all" ? "" : `${filter} `}suggestions.`);
    return 0;
  }
  if (command === "notify") {
    if (!rest.includes("--send")) {
      const members = byMember(await pendingNotices(db));
      const line = (notices: PendingNotice[]) => {
        const { to } = notices[0];
        const pages = [...new Set(notices.map((n) => n.page.title))].join(", ");
        return `  ${to.name} <${to.email}> — ${notices.length} ${notices.length === 1 ? "reply" : "replies"}, on ${pages}`;
      };
      const willSend = members.filter((m) => m[0].to.replyEmails);
      const willSkip = members.filter((m) => !m[0].to.replyEmails);
      if (!members.length) print("Nobody to email.");
      else
        print(
          [
            ...(willSend.length ? [`Would email ${count(willSend.length)}:`, ...willSend.map(line)] : []),
            ...(willSkip.length ? [`Would skip ${count(willSkip.length)} (reply emails turned off):`, ...willSkip.map(line)] : []),
            "",
            "Nothing sent. Re-run with --send to send.",
          ].join("\n"),
        );
      return 0;
    }
    if (!notify) throw new Error("notify --send needs the site address and an email sender");
    if (new URL(notify.baseUrl).hostname === "localhost") {
      print("The emails' links would point at localhost. Set BETTER_AUTH_URL to the site's address (it's in `vercel env pull`).");
      return 1;
    }
    const { sent, skipped } = await sendNotices(db, notify.baseUrl, notify.send);
    print(`Emailed ${count(sent.length)}.${skipped.length ? ` Skipped ${count(skipped.length)} (reply emails turned off).` : ""}`);
    return 0;
  }
  print(USAGE);
  return command ? 1 : 0;
}
