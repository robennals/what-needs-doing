"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import type { TargetRef } from "@/src/comments/target";
import { follow } from "@/src/follows/actions";
import { currentPath, signInHref, useViewer } from "@/src/ui/auth/viewer";
import { HeartIcon } from "./icons";
import { useDiscussionSummary } from "./useDiscussionSummary";

type Props = { target: TargetRef; title: string; className?: string };

function HeartToggle({ target, title, initial, className = "" }: Props & { initial: boolean | null }) {
  const router = useRouter();
  const { viewer, loaded } = useViewer();
  const [following, setFollowing] = useState<boolean | null>(initial);
  const [popped, setPopped] = useState(false);
  const [, startTransition] = useTransition();
  useEffect(() => setFollowing(initial), [initial]);

  function toggle() {
    if (!viewer) return router.push(signInHref(currentPath()));
    const next = !following;
    setFollowing(next);
    setPopped(next);
    startTransition(async () => {
      const result = await follow(target, next);
      if ("needs" in result) router.push(signInHref(currentPath()));
      else setFollowing(result.following);
    });
  }

  const on = following === true;
  return (
    <button
      type="button"
      onClick={toggle}
      disabled={loaded && viewer !== null && following === null}
      data-testid="heart"
      title={on ? `You get a daily email about new comments on ${title}` : `Follow: get a daily email about new comments on ${title}`}
      className={`group inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium ring-1 transition active:scale-95 motion-reduce:active:scale-100 ${
        on ? "bg-rose-50 text-rose-700 ring-rose-200" : "bg-white/70 text-stone-600 ring-stone-200 hover:text-rose-700 hover:ring-rose-200"
      } ${className}`}
    >
      <HeartIcon filled={on} className={`size-4 transition-transform ${popped ? "animate-[heart-pop_350ms_ease-out] motion-reduce:animate-none" : ""}`} />
      {on ? "Following" : "Follow"}
    </button>
  );
}

/** On a pre-built topic page: learns whether you follow it from the discussion summary. */
export function TopicHeartButton(props: Props) {
  const summary = useDiscussionSummary(props.target);
  const { viewer, loaded } = useViewer();
  const initial = loaded && !viewer ? false : (summary?.following ?? null);
  return <HeartToggle {...props} initial={initial} />;
}

/** On a server-rendered discussion page, which already knows. */
export function HeartButton(props: Props & { following: boolean }) {
  return <HeartToggle {...props} initial={props.following} />;
}
