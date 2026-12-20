import { describe, expect, it } from "vitest";
import type { CommentView } from "./tree";
import { withAdded, withDeleted, withReplaced } from "./treeEdits";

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
  resolution: null,
  children,
});

const reply = { outcome: "added" as const, reply: "Added.", resolvedAt: "2026-12-20T00:00:00.000Z", links: [] };

describe("tree edits", () => {
  it("adds a reply at the top of its level and counts it", () => {
    const tree = withAdded([view("a", null, [view("a1", "a")])], view("a2", "a"));
    expect(tree[0].children.map((c) => c.id)).toEqual(["a2", "a1"]);
    expect(tree[0].replyCount).toBe(2);
  });

  it("keeps replies when a comment is edited", () => {
    const tree = withReplaced([view("a", null, [view("a1", "a")])], { ...view("a"), body: "new" });
    expect([tree[0].body, tree[0].children.length]).toEqual(["new", 1]);
  });

  it("removes a lone comment but leaves [deleted] above replies", () => {
    expect(withDeleted([view("a")], "a")).toEqual([]);
    const [kept] = withDeleted([view("a", null, [view("a1", "a")])], "a");
    expect(kept).toMatchObject({ deleted: true, author: null, body: "" });
  });

  it("keeps the editors' reply when a comment is edited, and drops it when deleted", () => {
    const tree = withReplaced([{ ...view("a", null, [view("a1", "a")]), resolution: reply }], { ...view("a"), body: "new" });
    expect(tree[0].resolution).toEqual(reply);
    const [kept] = withDeleted(tree, "a");
    expect(kept.resolution).toBeNull();
  });
});
