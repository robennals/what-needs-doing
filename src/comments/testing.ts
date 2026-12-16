import type { Db } from "@/src/db/client";
import { comments, user, type CommentModeration } from "@/src/db/schema";

/** Test helpers for people and comments. */
export async function addUser(db: Db, id: string, opts: { name?: string; replyEmails?: boolean; digestEmails?: boolean } = {}) {
  const [row] = await db
    .insert(user)
    .values({ id, name: opts.name ?? id, email: `${id}@example.com`, replyEmails: opts.replyEmails, digestEmails: opts.digestEmails })
    .returning();
  return row;
}

export async function addComment(
  db: Db,
  authorId: string,
  target: { problemId?: string; organizationId?: string },
  opts: { parentId?: string; body?: string; moderation?: CommentModeration; createdAt?: Date; deletedAt?: Date } = {},
) {
  const [row] = await db
    .insert(comments)
    .values({
      ...target,
      authorId,
      parentId: opts.parentId,
      body: opts.body ?? "hello",
      moderation: opts.moderation ?? "visible",
      createdAt: opts.createdAt,
      deletedAt: opts.deletedAt,
    })
    .returning();
  return row;
}
