"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { deleteComment, editComment, postComment } from "@/src/comments/actions";
import { discussionHref, type TargetRef } from "@/src/comments/target";
import { groupHidden, MAX_DEPTH, type CommentView } from "@/src/comments/tree";
import { Avatar } from "@/src/ui/Avatar";
import { ResolutionReply } from "@/src/ui/resolutions/ResolutionReply";
import { MorphPart } from "@/src/ui/morph";
import { commentKey } from "@/src/ui/morphKeys";
import { CommentBody } from "./CommentBody";
import { repliesLabel } from "./counts";
import { Composer } from "./Composer";
import { RelativeTime } from "./RelativeTime";

export type TreeActions = {
  added: (comment: CommentView) => void;
  replaced: (comment: CommentView) => void;
  deleted: (id: string) => void;
};

const action = "rounded-full px-2 py-1 text-xs font-medium text-stone-600 transition hover:bg-stone-100 hover:text-stone-900";
/** The yes/no buttons of "Delete this comment?": at least 24px tall, so they're easy to hit (WCAG 2.5.8). */
const confirmAction = "min-h-6 rounded-full px-1.5 hover:bg-rose-100";

type Mode = "view" | "reply" | "edit" | "confirm-delete";

type Props = { node: CommentView; depth: number; target: TargetRef; actions: TreeActions };

/** One comment, Substack-style: avatar and name, the text, a quiet row of actions, then its replies along a thread line. */
export function CommentNode({ node, depth, target, actions }: Props) {
  const [mode, setMode] = useState<Mode>("view");
  const [collapsed, setCollapsed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [deleting, startDelete] = useTransition();

  // When a reply box, edit box or delete question closes, put keyboard focus back on the button that opened it,
  // rather than letting it fall to the top of the page.
  const buttons = { reply: useRef<HTMLButtonElement>(null), edit: useRef<HTMLButtonElement>(null), "confirm-delete": useRef<HTMLButtonElement>(null) };
  const previousMode = useRef<Mode>("view");
  useEffect(() => {
    const closed = previousMode.current;
    previousMode.current = mode;
    if (mode === "view" && closed !== "view") buttons[closed].current?.focus();
  }, [mode]);

  const share = async () => {
    const url = new URL(window.location.href);
    url.hash = `c-${node.id}`;
    await navigator.clipboard.writeText(url.toString());
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const showReplies = node.children.length > 0;
  const atLimit = depth >= MAX_DEPTH;

  return (
    <article
      id={`c-${node.id}`}
      aria-label={node.deleted ? "Deleted comment" : `Comment by ${node.author?.name ?? "someone"}`}
      data-testid="comment"
      data-depth={depth}
      className="scroll-mt-28"
    >
      <div className="comment-row flex gap-3 rounded-2xl">
        {node.deleted ? (
          <span className="size-8 shrink-0 rounded-full bg-stone-200" aria-hidden />
        ) : (
          <MorphPart morphKey={commentKey(node.id, "avatar")}>
            <Avatar name={node.author?.name ?? ""} image={node.author?.image ?? null} />
          </MorphPart>
        )}
        <div className="min-w-0 flex-1">
          <MorphPart morphKey={commentKey(node.id, "meta")}>
            <p className="flex flex-wrap items-baseline gap-x-2 text-sm leading-8">
              {node.deleted ? (
                <span className="text-stone-500 italic">[deleted]</span>
              ) : (
                <span className="font-semibold text-stone-900">{node.author?.name}</span>
              )}
              <a href={`#c-${node.id}`} className="text-stone-500 hover:text-stone-800">
                <RelativeTime iso={node.createdAt} />
              </a>
              {node.editedAt && !node.deleted && <span className="text-xs text-stone-500">edited</span>}
            </p>
          </MorphPart>

          {node.hiddenReason && (
            <p className="mb-1.5 rounded-xl bg-amber-50 px-3 py-1.5 text-xs text-amber-900 ring-1 ring-amber-200">
              Only you can see this — it was hidden because: {node.hiddenReason}
            </p>
          )}

          {mode === "edit" ? (
            <div className="mt-1">
              <Composer
                placeholder="Edit your comment"
                submitLabel="Save"
                pendingLabel="Saving…"
                initialText={node.body}
                autoFocus
                onSubmit={(body) => editComment(node.id, body)}
                onDone={(comment) => {
                  actions.replaced(comment);
                  setMode("view");
                }}
                onCancel={() => setMode("view")}
              />
            </div>
          ) : (
            !node.deleted && (
              <MorphPart morphKey={commentKey(node.id, "body")}>
                <CommentBody text={node.body} className="text-[15px] leading-relaxed text-stone-800" />
              </MorphPart>
            )
          )}

          {node.resolution && mode !== "edit" && <ResolutionReply resolution={node.resolution} withBadge />}

          {!node.deleted && mode !== "edit" && (
            <div className="-ml-2 mt-1 flex flex-wrap items-center gap-0.5">
              <button
                ref={buttons.reply}
                type="button"
                aria-expanded={mode === "reply"}
                className={action}
                onClick={() => setMode(mode === "reply" ? "view" : "reply")}
              >
                Reply
              </button>
              <button type="button" className={action} onClick={share}>
                {copied ? "Link copied" : "Share"}
              </button>
              {/* Button text changes aren't read out, so the confirmation is announced here too. */}
              <span role="status" className="sr-only">
                {copied ? "Link to this comment copied" : ""}
              </span>
              {node.mine &&
                (mode === "confirm-delete" ? (
                  <span className="ml-1 inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-xs text-rose-800 ring-1 ring-rose-200">
                    Delete this comment?
                    <button
                      type="button"
                      disabled={deleting}
                      className={`${confirmAction} font-semibold`}
                      onClick={() =>
                        startDelete(async () => {
                          if ((await deleteComment(node.id)).ok) actions.deleted(node.id);
                          setMode("view");
                        })
                      }
                    >
                      {deleting ? "Deleting…" : "Delete"}
                    </button>
                    {/* Focus starts on Cancel, the safe choice. */}
                    <button type="button" autoFocus className={confirmAction} onClick={() => setMode("view")}>
                      Cancel
                    </button>
                  </span>
                ) : (
                  <>
                    <button ref={buttons.edit} type="button" className={action} onClick={() => setMode("edit")}>
                      Edit
                    </button>
                    <button ref={buttons["confirm-delete"]} type="button" className={action} onClick={() => setMode("confirm-delete")}>
                      Delete
                    </button>
                  </>
                ))}
            </div>
          )}

          {mode === "reply" && (
            <div className="mt-2">
              <Composer
                placeholder={`Reply to ${node.author?.name ?? "this comment"}`}
                submitLabel="Reply"
                autoFocus
                onSubmit={(body) => postComment({ target, parentId: node.id, body })}
                onDone={(comment) => {
                  actions.added(comment);
                  setMode("view");
                  setCollapsed(false);
                }}
                onCancel={() => setMode("view")}
              />
            </div>
          )}
        </div>
      </div>

      {showReplies && (
        <div className="relative mt-3 pl-11">
          {/* The thread line under the avatar; clicking it folds the replies. */}
          <button
            type="button"
            aria-label={collapsed ? "Show replies" : "Hide replies"}
            aria-expanded={!collapsed}
            onClick={() => setCollapsed(!collapsed)}
            className="group absolute top-0 bottom-0 left-1 w-6 cursor-pointer"
          >
            <span className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 rounded-full bg-stone-200 transition group-hover:bg-stone-400" />
          </button>
          {collapsed ? (
            <button type="button" onClick={() => setCollapsed(false)} className="text-sm font-medium text-stone-600 hover:text-stone-900">
              Show {repliesLabel(node.replyCount || node.children.length)}
            </button>
          ) : atLimit ? (
            <Link
              href={`${discussionHref(target, node.id)}`}
              data-testid="continue-thread"
              className="inline-flex items-center gap-1 text-sm font-medium whitespace-nowrap text-stone-700 hover:text-stone-900"
            >
              Continue thread → <span className="font-normal text-stone-500">{repliesLabel(node.replyCount || node.children.length)}</span>
            </Link>
          ) : (
            <CommentList nodes={node.children} depth={depth + 1} target={target} actions={actions} />
          )}
        </div>
      )}
    </article>
  );
}

/** Sibling comments, with runs of hidden ones folded behind "Show hidden comment(s)". */
export function CommentList({ nodes, depth, target, actions }: { nodes: CommentView[]; depth: number; target: TargetRef; actions: TreeActions }) {
  return (
    <div className="space-y-6">
      {groupHidden(nodes).map((item) =>
        item.type === "comment" ? (
          <CommentNode key={item.node.id} node={item.node} depth={depth} target={target} actions={actions} />
        ) : (
          <HiddenGroup key={item.nodes[0].id} nodes={item.nodes} depth={depth} target={target} actions={actions} />
        ),
      )}
    </div>
  );
}

function HiddenGroup({ nodes, depth, target, actions }: { nodes: CommentView[]; depth: number; target: TargetRef; actions: TreeActions }) {
  const [open, setOpen] = useState(false);
  if (open)
    return (
      <div className="space-y-6 border-l-2 border-dashed border-stone-300 pl-3">
        {nodes.map((node) => (
          <CommentNode key={node.id} node={node} depth={depth} target={target} actions={actions} />
        ))}
      </div>
    );
  return (
    <button
      type="button"
      data-testid="hidden-comments"
      onClick={() => setOpen(true)}
      className="flex w-full items-center gap-3 rounded-2xl border border-dashed border-stone-300 px-4 py-2.5 text-left text-sm text-stone-600 transition hover:border-stone-400 hover:text-stone-800"
    >
      <span className="size-1.5 rounded-full bg-stone-300" aria-hidden />
      {nodes.length === 1 ? "Show hidden comment" : `Show ${nodes.length} hidden comments`}
    </button>
  );
}
