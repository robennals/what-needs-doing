import { and, eq, ne } from "drizzle-orm";
import type { Db } from "@/src/db/client";
import { comments, user } from "@/src/db/schema";
import { liveResolutions } from "@/src/resolutions/queries";
import type { Target } from "./target";
import { buildTree, countShown, isShown, type CommentRow, type CommentView } from "./tree";

/** How many top-level comments the topic page's preview shows. */
export const PREVIEW_SIZE = 3;

export async function loadCommentRows(db: Db, target: Pick<Target, "kind" | "id">): Promise<CommentRow[]> {
  const column = target.kind === "problem" ? comments.problemId : comments.organizationId;
  return db
    .select({
      id: comments.id,
      parentId: comments.parentId,
      authorId: comments.authorId,
      authorName: user.name,
      authorImage: user.image,
      body: comments.body,
      moderation: comments.moderation,
      moderationReason: comments.moderationReason,
      createdAt: comments.createdAt,
      editedAt: comments.editedAt,
      deletedAt: comments.deletedAt,
    })
    .from(comments)
    .innerJoin(user, eq(user.id, comments.authorId))
    .where(and(eq(column, target.id), ne(comments.moderation, "refused")));
}

export async function getDiscussion(db: Db, target: Pick<Target, "kind" | "id">, viewerId: string | null): Promise<CommentView[]> {
  const rows = await loadCommentRows(db, target);
  return buildTree(rows, viewerId, await liveResolutions(db, { commentIds: rows.map((r) => r.id) }));
}

export type Preview = { count: number; latest: CommentView[] };

/** The topic page's short preview: how many comments, and the newest few top-level ones. */
export async function getPreview(db: Db, target: Pick<Target, "kind" | "id">, viewerId: string | null): Promise<Preview> {
  const tree = await getDiscussion(db, target, viewerId);
  const latest = tree.filter(isShown).slice(0, PREVIEW_SIZE);
  return { count: countShown(tree), latest: latest.map((c) => ({ ...c, children: [] })) };
}
