import { eq } from "drizzle-orm";
import type { Db } from "@/src/db/client";
import { comments, problems, suggestions, user } from "@/src/db/schema";
import { resolveTarget, targetColumns } from "@/src/comments/target";
import { DEMO_ACCOUNTS } from "./accounts";
import { DEMO_THREADS, type DemoComment } from "./comments";
import { DEMO_SUGGESTIONS } from "./suggestions";

/** Local mode only: the demo accounts, their comment threads and their suggestions. */
export async function seedDemo(db: Db, now = new Date()): Promise<void> {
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
      for (const reply of comment.replies ?? []) await insert(reply, row.id);
    };
    for (const comment of thread.comments) await insert(comment, null);
  }
  for (const { problem: slug, by, ago, ...suggestion } of DEMO_SUGGESTIONS) {
    const [problem] = await db.select({ id: problems.id }).from(problems).where(eq(problems.slug, slug));
    if (!problem) throw new Error(`Demo suggestions: no problem "${slug}"`);
    await db.insert(suggestions).values({
      ...suggestion,
      problemId: problem.id,
      authorId: by,
      moderation: "visible",
      createdAt: new Date(now.getTime() - ago * 60_000),
    });
  }
}
