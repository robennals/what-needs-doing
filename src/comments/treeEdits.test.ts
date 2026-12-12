import { describe, expect, it } from "vitest";
import type { CommentView } from "./tree";
import { addComment, deleteComment, replaceComment } from "./treeEdits";

const view = (id: string, parentId: string | null = null, children: CommentView[] = []): CommentView => ({
  id,
  parentId,
  author: { id: "ann", name: "Ann", image: null },
  body: id,
  createdAt: "2026-01-01T00:00:00Z",
  editedAt: null,
  deleted: false,
  hidden: false,
  hiddenReason: null,
  mine: true,
  replyCount: children.length,
  children,
});

describe("tree edits", () => {
  it("adds a reply at the top of its level and counts it", () => {
    const tree = addComment([view("a", null, [view("a1", "a")])], view("a2", "a"));
    expect(tree[0].children.map((c) => c.id)).toEqual(["a2", "a1"]);
    expect(tree[0].replyCount).toBe(2);
  });

  it("keeps replies when a comment is edited", () => {
    const tree = replaceComment([view("a", null, [view("a1", "a")])], { ...view("a"), body: "new" });
    expect([tree[0].body, tree[0].children.length]).toEqual(["new", 1]);
  });

  it("removes a lone comment but leaves [deleted] above replies", () => {
    expect(deleteComment([view("a")], "a")).toEqual([]);
    const [kept] = deleteComment([view("a", null, [view("a1", "a")])], "a");
    expect(kept).toMatchObject({ deleted: true, author: null, body: "" });
  });
});
