"use server";

import { after } from "next/server";
import { siteUrl } from "@/src/auth/auth";
import { getCurrentUser } from "@/src/auth/session";
import { getDb } from "@/src/db/client";
import { tellAdminAboutComment } from "@/src/email/admin";
import { sendEmail } from "@/src/email/send";
import { replyEmail } from "@/src/email/templates";
import { deleteCommentFor, editCommentFor, postCommentFor, replyNoticeFor, type PostResult } from "./service";
import type { TargetRef } from "./target";

export async function postComment(input: { target: TargetRef; parentId?: string; body: string }): Promise<PostResult> {
  const db = await getDb();
  const result = await postCommentFor(db, await getCurrentUser(), input);
  if (!result.ok) return result;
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
  return editCommentFor(await getDb(), await getCurrentUser(), id, body);
}

export async function deleteComment(id: string): Promise<{ ok: boolean }> {
  return deleteCommentFor(await getDb(), await getCurrentUser(), id);
}
