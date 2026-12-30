import type { NewCommentNotice, ReplyNotice } from "@/src/comments/service";
import { excerpt, type DigestSection } from "@/src/email/templates";
import type { PendingNotice } from "@/src/resolutions/notify";
import { OUTCOME_LABEL } from "@/src/resolutions/labels";
import type { SuggestionForReview } from "@/src/suggestions/service";
import type { NewNotification } from "./store";

/*
 * The notifications that go with each email in src/email/templates.ts: the
 * same news, cut down to a line and an excerpt, linking to the same place.
 */

const SHORT = 140;

export function replyNotification(notice: ReplyNotice): NewNotification {
  return {
    userId: notice.to.id,
    kind: "reply",
    title: `${notice.replierName} replied to you on ${notice.pageTitle}`,
    body: excerpt(notice.replyBody, SHORT),
    href: notice.href,
  };
}

/** One per page in the daily round, so each links straight to its discussion. */
export function followedPageNotification(userId: string, section: DigestSection): NewNotification {
  const [latest] = section.excerpts;
  return {
    userId,
    kind: "followed_page",
    title: `${section.count} new comment${section.count === 1 ? "" : "s"} on ${section.title}`,
    body: latest ? `${latest.author}: ${excerpt(latest.text, SHORT)}` : "",
    href: section.href,
  };
}

/** One per reply, even when one email covers several, so each links to its own page. */
export function resolutionNotification(notice: PendingNotice): NewNotification {
  const what = notice.about.kind === "suggestion" ? "suggestion" : "comment";
  return {
    userId: notice.to.id,
    kind: "resolution",
    title: `The editors replied to your ${what} on ${notice.page.title}`,
    body: excerpt(`${OUTCOME_LABEL[notice.resolution.outcome]}. ${notice.resolution.reply}`, SHORT),
    href: notice.page.href,
  };
}

/** For the editor, as with their email about each new comment. */
export function newCommentNotification(userId: string, notice: NewCommentNotice): NewNotification {
  const what = notice.parentBody === null ? "commented" : "replied to a comment";
  return {
    userId,
    kind: "new_comment",
    title: `${notice.authorName} ${what} on ${notice.pageTitle}${notice.hiddenReason ? " (hidden by the abuse check)" : ""}`,
    body: excerpt(notice.body, SHORT),
    href: notice.href,
  };
}

/** For the editor, as with their email about each new suggestion. */
export function newSuggestionNotification(userId: string, s: SuggestionForReview): NewNotification {
  const what = s.kind === "organization" ? "an organization" : "something that would help";
  return {
    userId,
    kind: "new_suggestion",
    title: `${s.author.name} suggested ${what} for ${s.problem.title}${s.moderation === "collapsed" ? " (hidden by the abuse check)" : ""}`,
    body: excerpt(`${s.title}: ${s.body}`, SHORT),
    href: `/p/${s.problem.slug}`,
  };
}
