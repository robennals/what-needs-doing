import { describe, expect, it } from "vitest";
import { buildTree, countShown, findInTree, groupHidden, type CommentRow } from "./tree";

let clock = 0;
function row(id: string, opts: Partial<CommentRow> = {}): CommentRow {
  clock += 1;
  return {
    id,
    parentId: null,
    authorId: "ann",
    authorName: "Ann",
    authorImage: null,
    body: `body ${id}`,
    moderation: "visible",
    moderationReason: null,
    createdAt: new Date(Date.UTC(2026, 0, 1, 0, clock)),
    editedAt: null,
    deletedAt: null,
    ...opts,
  };
}

const ids = (nodes: { id: string }[]) => nodes.map((n) => n.id);

describe("buildTree", () => {
  it("nests replies and puts the newest first at every level", () => {
    const tree = buildTree([row("a"), row("b"), row("a1", { parentId: "a" }), row("a2", { parentId: "a" })], null);
    expect(ids(tree)).toEqual(["b", "a"]);
    expect(ids(tree[1].children)).toEqual(["a2", "a1"]);
    expect(tree[1].replyCount).toBe(2);
  });

  it("never includes refused comments or their replies", () => {
    const tree = buildTree([row("a", { moderation: "refused" }), row("a1", { parentId: "a" }), row("b")], null);
    expect(ids(tree)).toEqual(["b"]);
  });

  it("attaches the editors' reply to a comment, but not to a deleted one", () => {
    const reply = { outcome: "added" as const, reply: "Added.", resolvedAt: "2026-12-20T00:00:00.000Z", links: [] };
    const tree = buildTree(
      [row("a"), row("b", { deletedAt: new Date() }), row("b1", { parentId: "b" })],
      null,
      new Map([["a", reply], ["b", reply]]),
    );
    const [b, a] = tree;
    expect(a.resolution).toEqual(reply);
    expect(b.resolution).toBeNull();
    expect(b.children[0].resolution).toBeNull();
    expect(a.replyCount).toBe(0);
  });

  it("drops a deleted comment with no replies but keeps one holding a thread together", () => {
    const gone = new Date();
    const tree = buildTree([row("a", { deletedAt: gone }), row("b", { deletedAt: gone }), row("b1", { parentId: "b" })], null);
    expect(ids(tree)).toEqual(["b"]);
    expect(tree[0]).toMatchObject({ deleted: true, author: null, body: "", mine: false });
  });

  it("drops a deleted chain whose only replies were deleted too", () => {
    const gone = new Date();
    expect(buildTree([row("a", { deletedAt: gone }), row("a1", { parentId: "a", deletedAt: gone })], null)).toEqual([]);
  });

  it("hides a collapsed comment from others and explains it to its author", () => {
    const rows = [row("a", { moderation: "collapsed", moderationReason: "Personal insult." })];
    expect(buildTree(rows, "bob")[0]).toMatchObject({ hidden: true, hiddenReason: null, mine: false });
    expect(buildTree(rows, "ann")[0]).toMatchObject({ hidden: false, hiddenReason: "Personal insult.", mine: true });
  });

  it("does not count hidden or deleted comments as replies", () => {
    const tree = buildTree(
      [row("a"), row("a1", { parentId: "a", moderation: "collapsed", authorId: "bob" }), row("a2", { parentId: "a" })],
      "carl",
    );
    expect(tree[0].replyCount).toBe(1);
    expect(countShown(tree)).toBe(2);
  });
});

describe("groupHidden", () => {
  it("merges runs of adjacent hidden siblings", () => {
    const tree = buildTree(
      [
        row("a"),
        row("h1", { moderation: "collapsed", authorId: "x" }),
        row("h2", { moderation: "collapsed", authorId: "x" }),
        row("b"),
        row("h3", { moderation: "collapsed", authorId: "x" }),
      ],
      null,
    );
    expect(groupHidden(tree).map((i) => (i.type === "hidden" ? `hidden:${ids(i.nodes)}` : i.node.id))).toEqual([
      "hidden:h3",
      "b",
      "hidden:h2,h1",
      "a",
    ]);
  });
});

describe("findInTree", () => {
  it("returns a comment with its ancestors, outermost first", () => {
    const tree = buildTree([row("a"), row("b", { parentId: "a" }), row("c", { parentId: "b" })], null);
    const found = findInTree(tree, "c");
    expect(found?.node.id).toBe("c");
    expect(ids(found?.ancestors ?? [])).toEqual(["a", "b"]);
    expect(findInTree(tree, "nope")).toBeNull();
  });
});
