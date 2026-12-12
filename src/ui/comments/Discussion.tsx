"use client";

import { useEffect, useState } from "react";
import { postComment } from "@/src/comments/actions";
import type { TargetRef } from "@/src/comments/target";
import type { CommentView } from "@/src/comments/tree";
import { withAdded, withDeleted, withReplaced } from "@/src/comments/treeEdits";
import { composerKey } from "@/src/ui/morphKeys";
import { CommentList, type TreeActions } from "./CommentNode";
import { Composer } from "./Composer";

/** Scroll to the comment named in the address (#c-…) and flash it. */
function useHighlightFromHash() {
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (!id.startsWith("c-")) return;
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ block: "center" });
    const row = el.querySelector(".comment-row");
    row?.classList.add("comment-flash");
    const timer = setTimeout(() => row?.classList.remove("comment-flash"), 2400);
    return () => clearTimeout(timer);
  }, []);
}

type Props = {
  target: TargetRef;
  initialTree: CommentView[];
  /** Main discussion page (with a box for new top-level comments), or a deep thread's own page. */
  isThread: boolean;
  compose: boolean;
};

export function Discussion({ target, initialTree, isThread, compose }: Props) {
  const [tree, setTree] = useState(initialTree);
  useHighlightFromHash();
  const actions: TreeActions = {
    added: (comment) => setTree((t) => withAdded(t, comment)),
    replaced: (comment) => setTree((t) => withReplaced(t, comment)),
    deleted: (id) => setTree((t) => withDeleted(t, id)),
  };

  return (
    <div className="space-y-8">
      {!isThread && (
        <Composer
          placeholder={tree.length ? "Write a comment…" : "Start the discussion…"}
          submitLabel="Post"
          withAvatar
          morphKey={composerKey(target)}
          autoFocus={compose}
          onSubmit={(body) => postComment({ target, body })}
          onDone={actions.added}
        />
      )}
      {tree.length === 0 ? (
        <p className="rounded-2xl border-2 border-dashed border-stone-200 p-6 text-center text-stone-500">No comments yet. Be the first.</p>
      ) : (
        <CommentList nodes={tree} depth={0} target={target} actions={actions} />
      )}
    </div>
  );
}
