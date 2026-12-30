import { siteUrl } from "@/src/auth/auth";
import { replyNoticeFor } from "@/src/comments/service";
import type { Db } from "@/src/db/client";
import { replyNotification } from "@/src/notifications/messages";
import { addNotifications } from "@/src/notifications/store";
import { sendEmail, type EmailMessage } from "./send";
import { replyEmail } from "./templates";

/**
 * Tell the parent comment's author about a reply: always in their
 * notifications panel, and by email too unless they turned reply emails off.
 */
export async function tellAboutReply(db: Db, replyId: string, send: (message: EmailMessage) => Promise<void> = sendEmail): Promise<void> {
  const notice = await replyNoticeFor(db, replyId);
  if (!notice) return;
  await addNotifications(db, [replyNotification(notice)]);
  if (notice.to.replyEmails) await send(replyEmail(notice, siteUrl()));
}
