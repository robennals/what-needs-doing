import { countShown, type CommentView } from "./tree";

/** Re-count replies everywhere after a change. */
function recount(nodes: CommentView[]): CommentView[] {
  return nodes.map((node) => {
    const children = recount(node.children);
    return { ...node, children, replyCount: countShown(children) };
  });
}

function mapTree(nodes: CommentView[], fn: (node: CommentView) => CommentView | null): CommentView[] {
  return nodes.flatMap((node) => {
    const updated = fn({ ...node, children: mapTree(node.children, fn) });
    return updated ? [updated] : [];
  });
}

/** Add a just-posted comment at the top of its level (newest first). */
export function withAdded(tree: CommentView[], comment: CommentView): CommentView[] {
  if (!comment.parentId) return recount([comment, ...tree]);
  return recount(mapTree(tree, (n) => (n.id === comment.parentId ? { ...n, children: [comment, ...n.children] } : n)));
}

/** Swap in an edited comment, keeping its replies and the editors' reply to it. */
export function withReplaced(tree: CommentView[], comment: CommentView): CommentView[] {
  return recount(mapTree(tree, (n) => (n.id === comment.id ? { ...comment, children: n.children, resolution: n.resolution } : n)));
}

/** Remove a deleted comment, or leave "[deleted]" if it holds replies. */
export function withDeleted(tree: CommentView[], id: string): CommentView[] {
  return recount(
    mapTree(tree, (n) => {
      if (n.id !== id) return n;
      if (n.children.length === 0) return null;
      return { ...n, deleted: true, author: null, body: "", mine: false, hiddenReason: null, resolution: null };
    }),
  );
}
