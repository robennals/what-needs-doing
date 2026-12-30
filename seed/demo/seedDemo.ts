import { eq } from "drizzle-orm";
import type { Db } from "@/src/db/client";
import { comments, notifications, problems, resolutions, suggestions, user } from "@/src/db/schema";
import { replyNoticeFor } from "@/src/comments/service";
import { resolveTarget, targetColumns } from "@/src/comments/target";
import { replyNotification } from "@/src/notifications/messages";
import { DEMO_ACCOUNTS } from "./accounts";
import { DEMO_THREADS, type DemoComment } from "./comments";
import { DEMO_SUGGESTIONS, type DemoResolution } from "./suggestions";

const DAY_IN_MINUTES = 24 * 60;

/**
 * Local mode only: the demo accounts, their comment threads and their
 * suggestions, some with the editors' replies, and a notification for each
 * reply to someone else's comment (read, once it's a day old).
 */
export async function seedDemo(db: Db, now = new Date()): Promise<void> {
  const minutesAgo = (ago: number) => new Date(now.getTime() - ago * 60_000);
  // Already published, as if an earlier deploy carried them.
  const reply = ({ ago, links = [], ...r }: DemoResolution) => ({ ...r, links, resolvedAt: minutesAgo(ago), publishedAt: minutesAgo(ago) });
  await db.insert(user).values(DEMO_ACCOUNTS.map((a) => ({ ...a, emailVerified: true }))).onConflictDoNothing();
  for (const thread of DEMO_THREADS) {
    const target = await resolveTarget(db, thread.target);
    if (!target) throw new Error(`Demo comments: no ${thread.target.kind} "${thread.target.slug}"`);
    const insert = async (comment: DemoComment, parentId: string | null): Promise<void> => {
      const createdAt = new Date(now.getTime() - comment.ago * 60_000);
      const [row] = await db
        .insert(comments)
        .values({
          ...targetColumns(target),
          parentId,
          authorId: comment.by,
          body: comment.body,
          moderation: comment.collapsed ? "collapsed" : "visible",
          moderationReason: comment.collapsed ?? null,
          createdAt,
          editedAt: comment.edited ? new Date(createdAt.getTime() + 10 * 60_000) : null,
          deletedAt: comment.deleted ? createdAt : null,
        })
        .returning({ id: comments.id });
      if (comment.resolved) await db.insert(resolutions).values({ ...reply(comment.resolved), commentId: row.id });
      const notice = parentId ? await replyNoticeFor(db, row.id) : null;
      if (notice) {
        const readAt = comment.ago > DAY_IN_MINUTES ? createdAt : null;
        await db.insert(notifications).values({ ...replyNotification(notice), createdAt, readAt });
      }
      for (const child of comment.replies ?? []) await insert(child, row.id);
    };
    for (const comment of thread.comments) await insert(comment, null);
  }
  for (const { problem: slug, by, ago, resolved, ...suggestion } of DEMO_SUGGESTIONS) {
    const [problem] = await db.select({ id: problems.id }).from(problems).where(eq(problems.slug, slug));
    if (!problem) throw new Error(`Demo suggestions: no problem "${slug}"`);
    const [row] = await db
      .insert(suggestions)
      .values({ ...suggestion, problemId: problem.id, authorId: by, moderation: "visible", createdAt: minutesAgo(ago) })
      .returning({ id: suggestions.id });
    if (resolved) await db.insert(resolutions).values({ ...reply(resolved), suggestionId: row.id });
  }
}
