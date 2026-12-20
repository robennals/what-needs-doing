"use client";

import Link from "next/link";
import { discussionHref, type TargetRef } from "@/src/comments/target";
import { signInHref, useViewer } from "@/src/ui/auth/viewer";
import { Avatar } from "@/src/ui/Avatar";
import { ResolutionReply } from "@/src/ui/resolutions/ResolutionReply";
import { MorphBox, MorphPart } from "@/src/ui/morph";
import { avatarKey, commentKey, composerKey } from "@/src/ui/morphKeys";
import { plural, repliesLabel } from "./counts";
import { ReplyIcon } from "./icons";
import { RelativeTime } from "./RelativeTime";
import { useDiscussionSummary } from "./useDiscussionSummary";

/** The topic page's short look at its discussion; every part of it opens the full discussion. */
export function CommentPreview({ target }: { target: TargetRef }) {
  const summary = useDiscussionSummary(target);
  const { viewer, loaded } = useViewer();
  const href = discussionHref(target);
  // Opens the discussion with its comment box focused; signed-out people sign in first.
  const composeHref = loaded && !viewer ? signInHref(`${href}?compose=1`) : `${href}?compose=1`;
  const boxKey = composerKey(target);

  return (
    <section data-testid="comment-preview" className="vt-arrive">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-xl font-semibold">Discussion</h2>
        {summary && summary.preview.count > 0 && (
          <Link href={href} className="text-sm text-stone-500 hover:text-stone-900">
            {plural(summary.preview.count, "comment")}
          </Link>
        )}
      </div>

      <div className="mt-4 overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-stone-200">
        <Link
          href={composeHref}
          data-testid="preview-compose"
          className="flex items-center gap-3 border-b border-stone-100 px-5 py-4 transition hover:bg-stone-50"
        >
          <MorphPart morphKey={avatarKey(boxKey)}>
            {viewer ? <Avatar name={viewer.name} image={viewer.image} /> : <span className="size-8 shrink-0 rounded-full bg-stone-200" aria-hidden />}
          </MorphPart>
          <span className="relative flex-1 px-4 py-2 text-sm text-stone-500">
            <MorphBox morphKey={boxKey} className="rounded-2xl bg-white ring-1 ring-stone-200" />
            <span className="relative">{summary && summary.preview.count === 0 ? "Start the discussion…" : "Write a comment…"}</span>
          </span>
        </Link>

        {!summary ? (
          <div className="space-y-4 px-5 py-5" aria-hidden>
            {[0, 1].map((i) => (
              <div key={i} className="flex animate-pulse gap-3">
                <span className="size-8 rounded-full bg-stone-100" />
                <span className="flex-1 space-y-2 pt-1">
                  <span className="block h-3 w-28 rounded bg-stone-100" />
                  <span className="block h-3 w-full rounded bg-stone-100" />
                </span>
              </div>
            ))}
          </div>
        ) : summary.preview.count === 0 ? (
          <Link href={composeHref} className="block px-5 py-6 text-center text-sm text-stone-500 hover:text-stone-800">
            No comments yet. <span className="font-medium text-stone-900">Start the discussion</span>
          </Link>
        ) : (
          <>
            <ul className="divide-y divide-stone-100">
              {summary.preview.latest.map((comment) => (
                <li key={comment.id}>
                  <Link href={`${href}#c-${comment.id}`} data-testid="preview-comment" className="flex gap-3 px-5 py-4 transition hover:bg-stone-50">
                    <MorphPart morphKey={commentKey(comment.id, "avatar")}>
                      <Avatar name={comment.author?.name ?? ""} image={comment.author?.image ?? null} />
                    </MorphPart>
                    <div className="min-w-0 flex-1">
                      <MorphPart morphKey={commentKey(comment.id, "meta")}>
                        <p className="flex items-baseline gap-2 text-sm">
                          <span className="font-semibold text-stone-900">{comment.author?.name}</span>
                          <RelativeTime iso={comment.createdAt} className="text-stone-500" />
                        </p>
                      </MorphPart>
                      <MorphPart morphKey={commentKey(comment.id, "body")}>
                        <p className="mt-0.5 line-clamp-2 text-[15px] text-stone-700">{comment.body}</p>
                      </MorphPart>
                      {comment.resolution && <ResolutionReply resolution={comment.resolution} withBadge withoutLinks />}
                      {comment.replyCount > 0 && (
                        <p className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-stone-500">
                          <ReplyIcon className="size-3.5" />
                          {repliesLabel(comment.replyCount)}
                        </p>
                      )}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
            <Link href={href} className="block border-t border-stone-100 px-5 py-3.5 text-sm font-medium text-stone-900 transition hover:bg-stone-50">
              See all {plural(summary.preview.count, "comment")} →
            </Link>
          </>
        )}
      </div>
    </section>
  );
}
