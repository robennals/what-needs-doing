import { and, count, eq, gt } from "drizzle-orm";
import type { CurrentUser } from "@/src/auth/session";
import type { Db } from "@/src/db/client";
import { comments, organizations, problems, user, type CommentModeration } from "@/src/db/schema";
import { checkComment, ModerationUnavailableError, type Verdict } from "@/src/moderation/check";
import { MAX_COMMENT_LENGTH } from "./limits";
import { discussionHref, resolveTarget, targetColumns, type Target, type TargetRef } from "./target";
import { threadRootFor, type CommentView } from "./tree";

export const RATE_LIMIT = { count: 10, minutes: 10 };

export type Needs = "sign-in" | "name";
export type Failure = { ok: false; error: string; needs?: Needs };
export type PostResult = { ok: true; comment: CommentView } | Failure;

/** How each abuse-check verdict is stored, for comments and suggestions alike. */
export const MODERATION: Record<Verdict["verdict"], CommentModeration> = { fine: "visible", mild: "collapsed", severe: "refused" };

function gate(person: CurrentUser | null): Failure | null {
  if (!person) return { ok: false, error: "Sign in to comment.", needs: "sign-in" };
  if (!person.name.trim()) return { ok: false, error: "Choose a name before commenting.", needs: "name" };
  return null;
}

function cleanBody(body: string): string | Failure {
  const text = body.trim();
  if (!text) return { ok: false, error: "Write something first." };
  if (text.length > MAX_COMMENT_LENGTH)
    return { ok: false, error: `Comments can be up to ${MAX_COMMENT_LENGTH.toLocaleString()} characters.` };
  return text;
}

/** The abuse check, or a failure asking the person to try again if it couldn't run. */
export async function check(input: Parameters<typeof checkComment>[0]): Promise<Verdict | Failure> {
  try {
    return await checkComment(input);
  } catch (error) {
    if (error instanceof ModerationUnavailableError) return { ok: false, error: error.message };
    throw error;
  }
}

function viewFor(row: typeof comments.$inferSelect, author: CurrentUser): CommentView {
  return {
    id: row.id,
    parentId: row.parentId,
    author: { id: author.id, name: author.name, image: author.image },
    body: row.body,
    createdAt: row.createdAt.toISOString(),
    editedAt: row.editedAt?.toISOString() ?? null,
    deleted: false,
    hidden: false,
    hiddenReason: row.moderation === "collapsed" ? row.moderationReason : null,
    mine: true,
    replyCount: 0,
    // The editors only ever reply in seed/resolutions.ts; an edit keeps any reply (see withReplaced).
    resolution: null,
    children: [],
  };
}

const sameTarget = (row: typeof comments.$inferSelect, target: Target) =>
  target.kind === "problem" ? row.problemId === target.id : row.organizationId === target.id;

export async function postCommentFor(
  db: Db,
  person: CurrentUser | null,
  input: { target: TargetRef; parentId?: string; body: string },
): Promise<PostResult> {
  const blocked = gate(person);
  if (blocked || !person) return blocked!;
  const body = cleanBody(input.body);
  if (typeof body !== "string") return body;
  const target = await resolveTarget(db, input.target);
  if (!target) return { ok: false, error: "That page no longer exists." };

  let parent: typeof comments.$inferSelect | undefined;
  if (input.parentId) {
    [parent] = await db.select().from(comments).where(eq(comments.id, input.parentId));
    if (!parent || !sameTarget(parent, target) || parent.deletedAt || parent.moderation === "refused")
      return { ok: false, error: "That comment is no longer there to reply to." };
  }

  const since = new Date(Date.now() - RATE_LIMIT.minutes * 60_000);
  const [{ recent }] = await db
    .select({ recent: count() })
    .from(comments)
    .where(and(eq(comments.authorId, person.id), gt(comments.createdAt, since)));
  if (recent >= RATE_LIMIT.count) return { ok: false, error: "You're commenting very quickly. Please wait a few minutes." };

  const verdict = await check({ body, topicTitle: target.title, replyingTo: parent?.body });
  if ("ok" in verdict) return verdict;
  const moderation = MODERATION[verdict.verdict];
  const [row] = await db
    .insert(comments)
    .values({
      ...targetColumns(target),
      parentId: parent?.id ?? null,
      authorId: person.id,
      body,
      moderation,
      moderationReason: moderation === "visible" ? null : verdict.reason,
    })
    .returning();
  if (moderation === "refused") return { ok: false, error: `This comment wasn't posted: ${verdict.reason}` };
  return { ok: true, comment: viewFor(row, person) };
}

async function ownComment(db: Db, person: CurrentUser | null, id: string) {
  if (!person) return null;
  const [row] = await db.select().from(comments).where(eq(comments.id, id));
  return row && row.authorId === person.id && !row.deletedAt && row.moderation !== "refused" ? row : null;
}

export async function editCommentFor(db: Db, person: CurrentUser | null, id: string, newBody: string): Promise<PostResult> {
  const blocked = gate(person);
  if (blocked || !person) return blocked!;
  const row = await ownComment(db, person, id);
  if (!row) return { ok: false, error: "You can only edit your own comments." };
  const body = cleanBody(newBody);
  if (typeof body !== "string") return body;
  if (body === row.body) return { ok: true, comment: viewFor(row, person) };

  const target = await resolveTarget(db, await targetRefOf(db, row));
  let replyingTo: string | undefined;
  if (row.parentId) [{ body: replyingTo }] = await db.select({ body: comments.body }).from(comments).where(eq(comments.id, row.parentId));
  const verdict = await check({ body, topicTitle: target?.title ?? "", replyingTo });
  if ("ok" in verdict) return verdict;
  if (verdict.verdict === "severe") return { ok: false, error: `This edit wasn't saved: ${verdict.reason}` };
  const moderation = MODERATION[verdict.verdict];
  const [updated] = await db
    .update(comments)
    .set({ body, moderation, moderationReason: moderation === "visible" ? null : verdict.reason, editedAt: new Date() })
    .where(eq(comments.id, id))
    .returning();
  return { ok: true, comment: viewFor(updated, person) };
}

export async function deleteCommentFor(db: Db, person: CurrentUser | null, id: string): Promise<{ ok: boolean }> {
  const row = await ownComment(db, person, id);
  if (!row) return { ok: false };
  await db.update(comments).set({ deletedAt: new Date() }).where(eq(comments.id, id));
  return { ok: true };
}

/** The page a comment is on. */
export async function commentTargetRef(db: Db, commentId: string): Promise<TargetRef> {
  const [row] = await db.select().from(comments).where(eq(comments.id, commentId));
  return targetRefOf(db, row);
}

async function targetRefOf(db: Db, row: typeof comments.$inferSelect): Promise<TargetRef> {
  if (row.problemId) {
    const [p] = await db.select({ slug: problems.slug }).from(problems).where(eq(problems.id, row.problemId));
    return { kind: "problem", slug: p.slug };
  }
  const [o] = await db.select({ slug: organizations.slug }).from(organizations).where(eq(organizations.id, row.organizationId!));
  return { kind: "organization", slug: o.slug };
}

/** Ids of a comment's ancestors, outermost first. */
async function ancestorIds(db: Db, parentId: string | null): Promise<string[]> {
  const chain: string[] = [];
  let next = parentId;
  while (next) {
    chain.unshift(next);
    const [row] = await db.select({ parentId: comments.parentId }).from(comments).where(eq(comments.id, next));
    next = row?.parentId ?? null;
  }
  return chain;
}

/** Where a comment can be read: its discussion page (or deep-thread page), scrolled to it. */
export async function commentHref(db: Db, row: typeof comments.$inferSelect): Promise<string> {
  const ref = await targetRefOf(db, row);
  const root = threadRootFor(await ancestorIds(db, row.parentId));
  return `${discussionHref(ref, root ?? undefined)}#c-${row.id}`;
}

export type ReplyNotice = {
  /** `replyEmails`: whether they want an email about it, as well as the notification. */
  to: { id: string; email: string; name: string; replyEmails: boolean };
  replierName: string;
  pageTitle: string;
  parentBody: string;
  replyBody: string;
  /** Site-relative link to the reply. */
  href: string;
};

/** What to tell the parent comment's author about this reply, if anything. */
export async function replyNoticeFor(db: Db, replyId: string): Promise<ReplyNotice | null> {
  const [reply] = await db.select().from(comments).where(eq(comments.id, replyId));
  if (!reply?.parentId || reply.moderation !== "visible" || reply.deletedAt) return null;
  const [parent] = await db.select().from(comments).where(eq(comments.id, reply.parentId));
  if (!parent || parent.deletedAt || parent.authorId === reply.authorId) return null;
  const [[recipient], [replier]] = await Promise.all([
    db.select().from(user).where(eq(user.id, parent.authorId)),
    db.select().from(user).where(eq(user.id, reply.authorId)),
  ]);
  if (!recipient) return null;
  const target = await resolveTarget(db, await targetRefOf(db, reply));
  return {
    to: { id: recipient.id, email: recipient.email, name: recipient.name, replyEmails: recipient.replyEmails },
    replierName: replier.name,
    pageTitle: target?.title ?? "",
    parentBody: parent.body,
    replyBody: reply.body,
    href: await commentHref(db, reply),
  };
}

/** What the editor's email about a new comment says. */
export type NewCommentNotice = {
  authorName: string;
  authorEmail: string;
  pageTitle: string;
  body: string;
  /** The comment it replies to, if it's a reply. */
  parentBody: string | null;
  /** Why the abuse check hid it from others, if it did. */
  hiddenReason: string | null;
  /** Site-relative link to the comment. */
  href: string;
};

/** The editor's email about a just-posted comment; null if it was refused or is gone. */
export async function newCommentNoticeFor(db: Db, commentId: string): Promise<NewCommentNotice | null> {
  const [row] = await db.select().from(comments).where(eq(comments.id, commentId));
  if (!row || row.deletedAt || row.moderation === "refused") return null;
  const [[author], parent, target] = await Promise.all([
    db.select().from(user).where(eq(user.id, row.authorId)),
    row.parentId ? db.select({ body: comments.body }).from(comments).where(eq(comments.id, row.parentId)) : Promise.resolve([]),
    targetRefOf(db, row).then((ref) => resolveTarget(db, ref)),
  ]);
  return {
    authorName: author.name,
    authorEmail: author.email,
    pageTitle: target?.title ?? "",
    body: row.body,
    parentBody: parent[0]?.body ?? null,
    hiddenReason: row.moderation === "collapsed" ? row.moderationReason : null,
    href: await commentHref(db, row),
  };
}
