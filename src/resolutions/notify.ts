import { eq, inArray, isNull } from "drizzle-orm";
import { discussionHref } from "@/src/comments/target";
import type { Db } from "@/src/db/client";
import { comments, organizations, problems, resolutions, suggestions, user } from "@/src/db/schema";
import { sendEmail, type EmailMessage } from "@/src/email/send";
import { excerpt, resolutionEmail } from "@/src/email/templates";
import { resolutionNotification } from "@/src/notifications/messages";
import { addNotifications } from "@/src/notifications/store";
import { pageTitles, viewOf, type ResolutionView } from "./queries";

/** One member to tell about the editors' reply to what they wrote. */
export type PendingNotice = {
  resolutionId: string;
  to: { id: string; email: string; name: string; replyEmails: boolean };
  about: { kind: "suggestion"; title: string } | { kind: "comment"; excerpt: string };
  /** Where they wrote it: the problem page for a suggestion, the comment's thread for a comment. */
  page: { title: string; href: string };
  resolution: ResolutionView;
};

const author = { id: user.id, email: user.email, name: user.name, replyEmails: user.replyEmails } as const;

/**
 * Every reply whose member hasn't been emailed yet, live or not: whoever
 * runs `pnpm suggestions notify` does so once the deploy carrying them is
 * live. Includes replies to suggestions the abuse check folded away, which
 * aren't shown on the page but still deserve an answer.
 */
export async function pendingNotices(db: Db): Promise<PendingNotice[]> {
  const rows = await db.select().from(resolutions).where(isNull(resolutions.emailedAt));
  if (!rows.length) return [];
  const titles = await pageTitles(db, rows.flatMap((r) => r.links));
  const ids = (key: "suggestionId" | "commentId") => rows.flatMap((r) => (r[key] ? [r[key]] : []));

  const suggestionIds = ids("suggestionId");
  const suggestionRows = suggestionIds.length
    ? await db
        .select({ id: suggestions.id, title: suggestions.title, to: author, page: { slug: problems.slug, title: problems.title } })
        .from(suggestions)
        .innerJoin(user, eq(user.id, suggestions.authorId))
        .innerJoin(problems, eq(problems.id, suggestions.problemId))
        .where(inArray(suggestions.id, suggestionIds))
    : [];
  const bySuggestion = new Map(suggestionRows.map((s) => [s.id, s]));

  const commentIds = ids("commentId");
  const commentRows = commentIds.length
    ? await db
        .select({
          id: comments.id,
          body: comments.body,
          to: author,
          problem: { slug: problems.slug, title: problems.title },
          organization: { slug: organizations.slug, name: organizations.name },
        })
        .from(comments)
        .innerJoin(user, eq(user.id, comments.authorId))
        .leftJoin(problems, eq(problems.id, comments.problemId))
        .leftJoin(organizations, eq(organizations.id, comments.organizationId))
        .where(inArray(comments.id, commentIds))
    : [];
  const byComment = new Map(commentRows.map((c) => [c.id, c]));

  return rows.flatMap((row): PendingNotice[] => {
    const resolution = viewOf(row, titles);
    if (row.suggestionId) {
      const s = bySuggestion.get(row.suggestionId);
      if (!s) return [];
      return [{ resolutionId: row.id, to: s.to, about: { kind: "suggestion", title: s.title }, page: { title: s.page.title, href: `/p/${s.page.slug}` }, resolution }];
    }
    const c = byComment.get(row.commentId!);
    if (!c) return [];
    const target = c.problem
      ? { kind: "problem" as const, slug: c.problem.slug, title: c.problem.title }
      : { kind: "organization" as const, slug: c.organization!.slug, title: c.organization!.name };
    return [
      {
        resolutionId: row.id,
        to: c.to,
        about: { kind: "comment", excerpt: excerpt(c.body) },
        page: { title: target.title, href: discussionHref(target, c.id) },
        resolution,
      },
    ];
  });
}

/** Group notices by the member they go to, keeping each member's in order. */
export function byMember(notices: PendingNotice[]): PendingNotice[][] {
  const groups = new Map<string, PendingNotice[]>();
  for (const n of notices) groups.set(n.to.id, [...(groups.get(n.to.id) ?? []), n]);
  return [...groups.values()];
}

/**
 * Tell every member with replies they haven't heard about: a notification
 * for each reply, and one email covering all of them unless they turned
 * reply emails off. Mark them all as done so nobody is ever told twice (or
 * emailed late, if they turn reply emails back on).
 */
export async function sendNotices(
  db: Db,
  baseUrl: string,
  send: (message: EmailMessage) => Promise<void> = sendEmail,
  now = new Date(),
): Promise<{ sent: string[]; skipped: string[] }> {
  const result = { sent: [] as string[], skipped: [] as string[] };
  for (const notices of byMember(await pendingNotices(db))) {
    const { to } = notices[0];
    if (to.replyEmails) {
      await send(resolutionEmail(notices, baseUrl));
      result.sent.push(to.email);
    } else result.skipped.push(to.email);
    // One member at a time, so a failure part-way leaves the ones already sent marked.
    await addNotifications(db, notices.map(resolutionNotification), now);
    const ids = notices.map((n) => n.resolutionId);
    await db.update(resolutions).set({ emailedAt: now }).where(inArray(resolutions.id, ids));
  }
  return result;
}

/** What `notify` prints, and whether it worked. */
export type NotifyReport = { ok: boolean; text: string };

/** "1 member", "2 members". */
const members = (n: number) => `${n} ${n === 1 ? "member" : "members"}`;

/**
 * `pnpm suggestions notify`: without `send`, say who would be emailed about
 * new replies; with it, email them. Runs on the live site (see
 * app/api/admin/notify), which has the email keys.
 */
export async function notifyReport(
  db: Db,
  options: { send: boolean; baseUrl: string; sender?: (message: EmailMessage) => Promise<void> },
): Promise<NotifyReport> {
  if (!options.send) {
    const groups = byMember(await pendingNotices(db));
    if (!groups.length) return { ok: true, text: "Nobody to email." };
    const line = (notices: PendingNotice[]) => {
      const { to } = notices[0];
      const pages = [...new Set(notices.map((n) => n.page.title))].join(", ");
      return `  ${to.name} <${to.email}> — ${notices.length} ${notices.length === 1 ? "reply" : "replies"}, on ${pages}`;
    };
    const willSend = groups.filter((g) => g[0].to.replyEmails);
    const willSkip = groups.filter((g) => !g[0].to.replyEmails);
    const text = [
      ...(willSend.length ? [`Would email ${members(willSend.length)}:`, ...willSend.map(line)] : []),
      ...(willSkip.length ? [`Would skip emailing ${members(willSkip.length)} (reply emails turned off):`, ...willSkip.map(line)] : []),
      "",
      "Everyone listed also gets a notification on the site.",
      "Nothing sent. Re-run with --send to send.",
    ].join("\n");
    return { ok: true, text };
  }
  if (new URL(options.baseUrl).hostname === "localhost") {
    return { ok: false, text: "The emails' links would point at localhost. Set BETTER_AUTH_URL to the site's address." };
  }
  const { sent, skipped } = await sendNotices(db, options.baseUrl, options.sender);
  const skippedText = skipped.length ? ` Skipped emailing ${members(skipped.length)} (reply emails turned off).` : "";
  return { ok: true, text: `Emailed ${members(sent.length)}.${skippedText} Notified ${members(sent.length + skipped.length)} on the site.` };
}
