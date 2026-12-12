import type { ReplyNotice } from "@/src/comments/service";
import type { EmailMessage } from "./send";
import { unsubscribeToken, type EmailKind } from "./unsubscribe";

export type DigestSection = {
  kind: "comments";
  title: string;
  /** Site-relative link to the page's discussion. */
  href: string;
  count: number;
  excerpts: { author: string; text: string }[];
};

export type Digest = { to: { id: string; email: string; name: string }; sections: DigestSection[] };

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
