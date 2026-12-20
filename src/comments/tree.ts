import type { CommentModeration } from "@/src/db/schema";
import type { ResolutionView } from "@/src/resolutions/queries";

/** A comment as loaded from the database, with its author. */
export type CommentRow = {
  id: string;
  parentId: string | null;
  authorId: string;
  authorName: string;
  authorImage: string | null;
  body: string;
  moderation: CommentModeration;
  moderationReason: string | null;
  createdAt: Date;
  editedAt: Date | null;
  deletedAt: Date | null;
};

/** A comment as one viewer sees it. */
export type CommentView = {
  id: string;
  parentId: string | null;
  /** Null once deleted. */
  author: { id: string; name: string; image: string | null } | null;
  /** Empty once deleted. */
  body: string;
  createdAt: string;
  editedAt: string | null;
  deleted: boolean;
  /** Folded away for this viewer by the abuse check (never for its own author). */
  hidden: boolean;
  /** Why the check folded it away; only its author gets this. */
  hiddenReason: string | null;
  mine: boolean;
  /** Replies at any depth that this viewer sees normally. */
  replyCount: number;
  /** The editors' reply, when they treated the comment as a suggestion; never on a deleted one. */
  resolution: ResolutionView | null;
  children: CommentView[];
};

const newestFirst = (a: CommentView, b: CommentView) => b.createdAt.localeCompare(a.createdAt);

/** Whether a viewer sees this comment normally (not deleted, not folded away). */
export function isShown(node: Pick<CommentView, "deleted" | "hidden">): boolean {
  return !node.deleted && !node.hidden;
}

/** Comments a viewer sees normally among these and everything under them. */
export function countShown(nodes: CommentView[]): number {
  return nodes.reduce((n, c) => n + c.replyCount + (isShown(c) ? 1 : 0), 0);
}

/**
 * Nest comments into threads, newest first at every level. Refused comments
 * are dropped; a deleted comment stays as "[deleted]" only while it still has
 * replies to hold together.
 */
export function buildTree(rows: CommentRow[], viewerId: string | null, resolutions: Map<string, ResolutionView> = new Map()): CommentView[] {
  const nodes = new Map<string, CommentView>();
  for (const row of rows) {
    if (row.moderation === "refused") continue;
    const deleted = row.deletedAt !== null;
    const mine = row.authorId === viewerId;
    const collapsed = row.moderation === "collapsed";
    nodes.set(row.id, {
      id: row.id,
      parentId: row.parentId,
      author: deleted ? null : { id: row.authorId, name: row.authorName, image: row.authorImage },
      body: deleted ? "" : row.body,
      createdAt: row.createdAt.toISOString(),
      editedAt: row.editedAt?.toISOString() ?? null,
      deleted,
      hidden: collapsed && !mine && !deleted,
      hiddenReason: collapsed && mine ? row.moderationReason : null,
      mine: mine && !deleted,
      replyCount: 0,
      resolution: deleted ? null : (resolutions.get(row.id) ?? null),
      children: [],
    });
  }
  const roots: CommentView[] = [];
  for (const node of nodes.values()) {
    const parent = node.parentId ? nodes.get(node.parentId) : undefined;
    if (parent) parent.children.push(node);
    else if (!node.parentId) roots.push(node);
    // A reply whose parent was refused is dropped along with it.
  }
  return prune(roots);
}

/** Sort, drop deleted comments with nothing under them, and count replies — bottom up. */
function prune(level: CommentView[]): CommentView[] {
  const kept: CommentView[] = [];
  for (const node of level) {
    node.children = prune(node.children);
    if (node.deleted && node.children.length === 0) continue;
    node.replyCount = countShown(node.children);
    kept.push(node);
  }
  return kept.sort(newestFirst);
}

export type TreeItem = { type: "comment"; node: CommentView } | { type: "hidden"; nodes: CommentView[] };

/** Runs of adjacent hidden siblings become one "Show N hidden comments" line. */
export function groupHidden(nodes: CommentView[]): TreeItem[] {
  const items: TreeItem[] = [];
  for (const node of nodes) {
    const last = items.at(-1);
    if (!node.hidden) items.push({ type: "comment", node });
    else if (last?.type === "hidden") last.nodes.push(node);
    else items.push({ type: "hidden", nodes: [node] });
  }
  return items;
}

/** A comment and the chain of comments above it, for a "continue thread" page. */
export function findInTree(tree: CommentView[], id: string): { node: CommentView; ancestors: CommentView[] } | null {
  for (const node of tree) {
    if (node.id === id) return { node, ancestors: [] };
    const found = findInTree(node.children, id);
    if (found) return { node: found.node, ancestors: [node, ...found.ancestors] };
  }
  return null;
}

/** Levels of replies shown under a thread's top before "Continue thread →". */
export const MAX_DEPTH = 3;

/**
 * Which comment a deep comment's thread page is rooted at, given the ids of
 * its ancestors (outermost first), or null when it shows on the main
 * discussion page. Thread pages start every MAX_DEPTH levels.
 */
export function threadRootFor(ancestorIds: string[]): string | null {
  const depth = ancestorIds.length;
  if (depth <= MAX_DEPTH) return null;
  return ancestorIds[MAX_DEPTH * Math.floor((depth - 1) / MAX_DEPTH)];
}
