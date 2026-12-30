import type { NewCommentNotice, ReplyNotice } from "@/src/comments/service";
import type { PendingNotice } from "@/src/resolutions/notify";
import type { SuggestionForReview } from "@/src/suggestions/service";
import type { EmailMessage } from "./send";
import { unsubscribeToken, type EmailKind } from "./unsubscribe";
import { OUTCOME_LABEL } from "@/src/resolutions/labels";

export type DigestSection = {
  kind: "comments";
  title: string;
  /** Site-relative link to the page's discussion. */
  href: string;
  count: number;
  excerpts: { author: string; text: string }[];
};

/** `to.digestEmails`: whether they want it by email, as well as in their notifications. */
export type Digest = { to: { id: string; email: string; name: string; digestEmails: boolean }; sections: DigestSection[] };

const escape = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** First ~n characters on one line, cut at a word. */
export function excerpt(text: string, n = 200): string {
  const flat = text.replace(/\s+/g, " ").trim();
  if (flat.length <= n) return flat;
  return `${flat.slice(0, flat.lastIndexOf(" ", n) > n / 2 ? flat.lastIndexOf(" ", n) : n)}…`;
}

function footer(baseUrl: string, userId: string, kind: EmailKind) {
  const url = `${baseUrl}/unsubscribe?token=${unsubscribeToken(userId, kind)}`;
  const what = kind === "reply" ? "emails about replies" : "the daily email";
  return {
    url,
    text: `\n\n—\nStop ${what}: ${url}\nManage emails: ${baseUrl}/account`,
    html: `<p style="margin-top:32px;color:#a8a29e;font-size:12px">You can <a href="${url}" style="color:#a8a29e">stop ${what}</a> or <a href="${baseUrl}/account" style="color:#a8a29e">manage emails</a>.</p>`,
    headers: { "List-Unsubscribe": `<${url}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
  };
}

const wrap = (inner: string) =>
  `<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;max-width:560px;margin:0 auto;color:#1c1917;line-height:1.5">${inner}</div>`;

const quote = (text: string) =>
  `<blockquote style="margin:12px 0;padding:4px 12px;border-left:3px solid #e7e5e4;color:#57534e">${escape(text)}</blockquote>`;

const button = (href: string, label: string) =>
  `<p><a href="${href}" style="display:inline-block;background:#1c1917;color:#fff;padding:8px 16px;border-radius:999px;text-decoration:none;font-size:14px">${label}</a></p>`;

export function replyEmail(notice: ReplyNotice, baseUrl: string): EmailMessage {
  const link = `${baseUrl}${notice.href}`;
  const foot = footer(baseUrl, notice.to.id, "reply");
  return {
    to: notice.to.email,
    subject: `${notice.replierName} replied to you on ${notice.pageTitle}`,
    text: `${notice.replierName} replied to your comment on ${notice.pageTitle}.\n\nYou wrote:\n> ${excerpt(notice.parentBody)}\n\n${notice.replierName} wrote:\n${notice.replyBody}\n\nReply: ${link}${foot.text}`,
    html: wrap(
      `<p><strong>${escape(notice.replierName)}</strong> replied to your comment on <strong>${escape(notice.pageTitle)}</strong>.</p>` +
        `<p style="color:#78716c;font-size:13px;margin-bottom:0">You wrote</p>${quote(excerpt(notice.parentBody))}` +
        `<p style="white-space:pre-wrap">${escape(notice.replyBody)}</p>` +
        button(link, "Reply") +
        foot.html,
    ),
    headers: foot.headers,
  };
}

export function digestEmail(digest: Digest, baseUrl: string): EmailMessage {
  const total = digest.sections.reduce((n, s) => n + s.count, 0);
  const foot = footer(baseUrl, digest.to.id, "digest");
  const pages = digest.sections.length;
  const subject =
    pages === 1
      ? `${total} new comment${total === 1 ? "" : "s"} on ${digest.sections[0].title}`
      : `${total} new comments on ${pages} pages you follow`;
  const text = digest.sections
    .map((s) => `${s.title} — ${s.count} new\n${s.excerpts.map((e) => `  ${e.author}: ${excerpt(e.text, 140)}`).join("\n")}\n  ${baseUrl}${s.href}`)
    .join("\n\n");
  const html = digest.sections
    .map(
      (s) =>
        `<h2 style="font-size:17px;margin:24px 0 4px"><a href="${baseUrl}${s.href}" style="color:#1c1917">${escape(s.title)}</a></h2>` +
        `<p style="margin:0;color:#78716c;font-size:13px">${s.count} new comment${s.count === 1 ? "" : "s"}</p>` +
        s.excerpts.map((e) => `<p style="margin:8px 0"><strong>${escape(e.author)}</strong> ${escape(excerpt(e.text, 140))}</p>`).join(""),
    )
    .join("");
  return {
    to: digest.to.email,
    subject,
    text: `New on pages you follow:\n\n${text}${foot.text}`,
    html: wrap(`<p>New on pages you follow:</p>${html}${foot.html}`),
    headers: foot.headers,
  };
}

const hiddenNote = (reason: string | null) =>
  reason
    ? { text: `\n\nThe abuse check hid this from others: ${reason}`, html: `<p style="color:#b45309">The abuse check hid this from others: ${escape(reason)}</p>` }
    : { text: "", html: "" };

/** Tells the editor about a new comment. */
export function newCommentEmail(notice: NewCommentNotice, to: string, baseUrl: string): EmailMessage {
  const link = `${baseUrl}${notice.href}`;
  const what = notice.parentBody === null ? "commented" : "replied to a comment";
  const hidden = hiddenNote(notice.hiddenReason);
  const inReplyTo = notice.parentBody === null ? null : excerpt(notice.parentBody);
  return {
    to,
    subject: `${notice.authorName} ${what} on ${notice.pageTitle}`,
    text:
      `${notice.authorName} (${notice.authorEmail}) ${what} on ${notice.pageTitle}.` +
      (inReplyTo === null ? "" : `\n\nIn reply to:\n> ${inReplyTo}`) +
      `\n\n${notice.body}${hidden.text}\n\nSee it: ${link}`,
    html: wrap(
      `<p><strong>${escape(notice.authorName)}</strong> (${escape(notice.authorEmail)}) ${what} on <strong>${escape(notice.pageTitle)}</strong>.</p>` +
        (inReplyTo === null ? "" : `<p style="color:#78716c;font-size:13px;margin-bottom:0">In reply to</p>${quote(inReplyTo)}`) +
        `<p style="white-space:pre-wrap">${escape(notice.body)}</p>` +
        hidden.html +
        button(link, "See it"),
    ),
  };
}

/** Tells the editor about a new suggestion waiting for review. */
export function newSuggestionEmail(s: SuggestionForReview, to: string, baseUrl: string): EmailMessage {
  const link = `${baseUrl}/p/${s.problem.slug}`;
  const what = s.kind === "organization" ? "an organization" : "something that would help";
  const hidden = hiddenNote(s.moderation === "collapsed" ? s.moderationReason : null);
  const review = "Reply to it in seed/resolutions.ts (find it with `pnpm suggestions list`): see docs/reviewing-suggestions.md.";
  return {
    to,
    subject: `${s.author.name} suggested ${what} for ${s.problem.title}: ${s.title}`,
    text:
      `${s.author.name} (${s.author.email}) suggested ${what} for ${s.problem.title}.\n\n${s.title}` +
      (s.url ? `\n${s.url}` : "") +
      `\n\n${s.body}${hidden.text}\n\nSee the page: ${link}\n${review}`,
    html: wrap(
      `<p><strong>${escape(s.author.name)}</strong> (${escape(s.author.email)}) suggested ${what} for <strong>${escape(s.problem.title)}</strong>.</p>` +
        `<h2 style="font-size:17px;margin:16px 0 4px">${escape(s.title)}</h2>` +
        (s.url ? `<p style="margin:0"><a href="${escape(s.url)}">${escape(s.url)}</a></p>` : "") +
        `<p style="white-space:pre-wrap">${escape(s.body)}</p>` +
        hidden.html +
        button(link, "See the page") +
        `<p style="color:#78716c;font-size:13px">${escape(review)}</p>`,
    ),
  };
}

/** Tells a member what the editors did with their suggestion or comment, and why. */
/** What a notice is about, for a heading: "suggestion" or "comment". */
const noticeKind = (n: PendingNotice) => (n.about.kind === "suggestion" ? "suggestion" : "comment");

/** The subject line: names the page when every reply is about the same kind of thing on one page. */
function resolutionSubject(notices: PendingNotice[]): string {
  const [first] = notices;
  if (notices.length === 1) return `Your ${noticeKind(first)} on ${first.page.title}`;
  const samePlace = notices.every((n) => noticeKind(n) === noticeKind(first) && n.page.title === first.page.title);
  return samePlace ? `Your ${notices.length} ${noticeKind(first)}s on ${first.page.title}` : `Replies to ${notices.length} things you wrote`;
}

/**
 * One email telling a member about every editors' reply they haven't heard
 * about yet. `notices` are all for the same member, and there is at least one.
 */
export function resolutionEmail(notices: PendingNotice[], baseUrl: string): EmailMessage {
  const [first] = notices;
  const foot = footer(baseUrl, first.to.id, "reply");
  const several = notices.length > 1;
  const intro = several
    ? `The editors have replied to ${notices.length} things you wrote.`
    : `The editors have replied to your ${noticeKind(first)} on ${first.page.title}.`;
  const items = notices.map((n) => {
    const pageLink = `${baseUrl}${n.page.href}`;
    const wrote = n.about.kind === "suggestion" ? n.about.title : n.about.excerpt;
    const links = n.resolution.links.map((l) => ({ title: l.title, url: `${baseUrl}${l.href}` }));
    const heading = `Your ${noticeKind(n)} on ${n.page.title}`;
    return {
      text:
        (several ? `${heading}\n\n` : "") +
        `You wrote:\n> ${wrote}\n\n${OUTCOME_LABEL[n.resolution.outcome]}. ${n.resolution.reply}` +
        links.map((l) => `\n\n${l.title}: ${l.url}`).join("") +
        `\n\nSee it on the page: ${pageLink}`,
      html:
        (several ? `<h3 style="margin:24px 0 4px;font-size:15px">${escape(heading)}</h3>` : "") +
        `<p style="color:#78716c;font-size:13px;margin-bottom:0">You wrote</p>${quote(wrote)}` +
        `<p style="white-space:pre-wrap"><strong>${OUTCOME_LABEL[n.resolution.outcome]}.</strong> ${escape(n.resolution.reply)}</p>` +
        links.map((l) => `<p style="margin:4px 0">→ <a href="${escape(l.url)}">${escape(l.title)}</a></p>`).join("") +
        button(pageLink, "See it on the page"),
    };
  });
  return {
    to: first.to.email,
    subject: resolutionSubject(notices),
    text: `${intro}\n\n${items.map((i) => i.text).join("\n\n---\n\n")}${foot.text}`,
    html: wrap(
      `<p>${several ? escape(intro) : `The editors have replied to your ${noticeKind(first)} on <strong>${escape(first.page.title)}</strong>.`}</p>` +
        items.map((i) => i.html).join("") +
        foot.html,
    ),
    headers: foot.headers,
  };
}
