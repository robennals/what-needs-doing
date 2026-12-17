import { siteUrl } from "@/src/auth/auth";
import { newCommentNoticeFor } from "@/src/comments/service";
import type { Db } from "@/src/db/client";
import { adminEmail } from "@/src/env";
import { suggestionForReview } from "@/src/suggestions/service";
import { sendEmail } from "./send";
import { newCommentEmail, newSuggestionEmail } from "./templates";

/*
 * Emails to the site's editor (ADMIN_EMAIL) about each new comment and
 * suggestion, so nothing posted goes unseen. Nothing is sent when ADMIN_EMAIL
 * is unset, or for what the editor posted themselves.
 */

const sameAddress = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export async function tellAdminAboutComment(db: Db, commentId: string): Promise<void> {
  const to = adminEmail();
  if (!to) return;
  const notice = await newCommentNoticeFor(db, commentId);
  if (notice && !sameAddress(notice.authorEmail, to)) await sendEmail(newCommentEmail(notice, to, siteUrl()));
}

export async function tellAdminAboutSuggestion(db: Db, suggestionId: string): Promise<void> {
  const to = adminEmail();
  if (!to) return;
  const suggestion = await suggestionForReview(db, suggestionId);
  if (suggestion && !sameAddress(suggestion.author.email, to)) await sendEmail(newSuggestionEmail(suggestion, to, siteUrl()));
}
