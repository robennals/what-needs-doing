"use server";

import { updateTag } from "next/cache";
import { after } from "next/server";
import { siteUrl } from "@/src/auth/auth";
import { getCurrentUser } from "@/src/auth/session";
import { getDb } from "@/src/db/client";
import { tellAdminAboutComment } from "@/src/email/admin";
import { sendEmail } from "@/src/email/send";
import { replyEmail } from "@/src/email/templates";
import { commentTargetRef, deleteCommentFor, editCommentFor, postCommentFor, replyNoticeFor, type PostResult } from "./service";
import { publicPreviewTag, type TargetRef } from "./target";

/**
 * Throws away the page's cached comment preview (see app/api/discussion/route.ts),
 * so the next signed-out visitor gets the new one, not the old one while a new
 * one is made in the background.
 */
function refreshPublicPreview(target: TargetRef) {
  updateTag(publicPreviewTag(target));
}

export async function postComment(input: { target: TargetRef; parentId?: string; body: string }): Promise<PostResult> {
  const db = await getDb();
  const result = await postCommentFor(db, await getCurrentUser(), input);
  if (!result.ok) return result;
  refreshPublicPreview(input.target);
  const id = result.comment.id;
  // Emails go after the response, so posting doesn't wait on the email service.
  after(() => tellAdminAboutComment(db, id));
  if (input.parentId) {
    after(async () => {
      const notice = await replyNoticeFor(db, id);
      if (notice) await sendEmail(replyEmail(notice, siteUrl()));
    });
  }
  return result;
}

export async function editComment(id: string, body: string): Promise<PostResult> {
  const db = await getDb();
  const result = await editCommentFor(db, await getCurrentUser(), id, body);
  if (result.ok) refreshPublicPreview(await commentTargetRef(db, id));
  return result;
}

export async function deleteComment(id: string): Promise<{ ok: boolean }> {
  const db = await getDb();
  const result = await deleteCommentFor(db, await getCurrentUser(), id);
  if (result.ok) refreshPublicPreview(await commentTargetRef(db, id));
  return result;
}
