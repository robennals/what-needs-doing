import { siteUrl } from "@/src/auth/auth";
import { newCommentNoticeFor } from "@/src/comments/service";
import type { Db } from "@/src/db/client";
import { adminEmail } from "@/src/env";
import { newCommentNotification, newSuggestionNotification } from "@/src/notifications/messages";
import { addNotifications, userIdByEmail } from "@/src/notifications/store";
import { suggestionForReview } from "@/src/suggestions/service";
import { sendEmail } from "./send";
import { newCommentEmail, newSuggestionEmail } from "./templates";

/*
 * Emails to the site's editor (ADMIN_EMAIL) about each new comment and
 * suggestion, so nothing posted goes unseen, and the same news in their
 * notifications panel if they have an account with that address. Nothing is
 * sent when ADMIN_EMAIL is unset, or for what the editor posted themselves.
 */

const sameAddress = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export async function tellAdminAboutComment(db: Db, commentId: string): Promise<void> {
  const to = adminEmail();
  if (!to) return;
  const notice = await newCommentNoticeFor(db, commentId);
  if (!notice || sameAddress(notice.authorEmail, to)) return;
  const editorId = await userIdByEmail(db, to);
  if (editorId) await addNotifications(db, [newCommentNotification(editorId, notice)]);
  await sendEmail(newCommentEmail(notice, to, siteUrl()));
}

export async function tellAdminAboutSuggestion(db: Db, suggestionId: string): Promise<void> {
  const to = adminEmail();
  if (!to) return;
  const suggestion = await suggestionForReview(db, suggestionId);
  if (!suggestion || sameAddress(suggestion.author.email, to)) return;
  const editorId = await userIdByEmail(db, to);
  if (editorId) await addNotifications(db, [newSuggestionNotification(editorId, suggestion)]);
  await sendEmail(newSuggestionEmail(suggestion, to, siteUrl()));
}
