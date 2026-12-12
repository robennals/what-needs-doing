import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/src/auth/session";
import { getDiscussion } from "@/src/comments/queries";
import { discussionHref, resolveTarget, type TargetRef } from "@/src/comments/target";
import { countShown, findInTree, threadRootFor } from "@/src/comments/tree";
import { getDb } from "@/src/db/client";
import { isFollowing } from "@/src/follows/follows";
import { Avatar } from "@/src/ui/Avatar";
import { themeFor } from "@/src/ui/colors";
import { MorphBox, MorphTitle } from "@/src/ui/morph";
import { organizationKey, problemKey } from "@/src/ui/morphKeys";
import { Discussion } from "./Discussion";
import { plural } from "./counts";
import { HeartButton } from "./HeartButton";

type Props = { target: TargetRef; threadRootId?: string; compose?: boolean };

/** A topic's full discussion, or one deep thread of it. Rendered on request, since it depends on who is looking. */
export async function DiscussionPage({ target: ref, threadRootId, compose = false }: Props) {
  const db = await getDb();
  const [target, me] = await Promise.all([resolveTarget(db, ref), getCurrentUser()]);
  if (!target) notFound();
  const [tree, following] = await Promise.all([getDiscussion(db, target, me?.id ?? null), me ? isFollowing(db, me.id, target) : false]);

  const thread = threadRootId ? findInTree(tree, threadRootId) : null;
  if (threadRootId && !thread) notFound();
  const parent = thread?.ancestors.at(-1);
  const upHref = parent
    ? `${discussionHref(ref, threadRootFor(thread!.ancestors.slice(0, -1).map((a) => a.id)) ?? undefined)}#c-${parent.id}`
    : null;

  const key = target.kind === "problem" ? problemKey(target.slug) : organizationKey(target.slug);
  const theme = target.kind === "problem" ? themeFor(target.colorKey) : null;
  const count = countShown(tree);

  return (
    <article className="mx-auto max-w-3xl space-y-8 pt-4">
      <header className="space-y-5">
        {/* The topic, shrunk to a link back to it, so it's clear this page is its conversation. */}
        <div className="flex items-center gap-3">
          <Link href={target.href} data-testid="discussion-topic" className="group relative min-w-0 flex-1 px-4 py-3">
            <MorphBox
              morphKey={key}
              className={`rounded-2xl ring-1 transition group-hover:shadow-md ${theme ? `${theme.soft} ${theme.ring}` : "bg-stone-100 ring-stone-200"}`}
            />
            <span className="relative flex items-center gap-3">
              <span aria-hidden className="vt-arrive text-stone-400 transition group-hover:-translate-x-0.5 group-hover:text-stone-700">
                ←
              </span>
              <span className="min-w-0">
                <span className="vt-arrive block text-xs font-medium text-stone-500">{target.kind === "problem" ? "Problem" : "Organization"}</span>
                <span className={`block font-semibold leading-snug ${theme?.text ?? "text-stone-900"}`}>
                  <MorphTitle morphKey={key}>{target.title}</MorphTitle>
                </span>
              </span>
            </span>
          </Link>
          <HeartButton target={ref} title={target.title} following={following} className="vt-arrive" />
        </div>
        <div className="vt-arrive flex items-baseline gap-3">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Discussion</h1>
          <p className="text-sm text-stone-500">{plural(count, "comment")}</p>
        </div>
      </header>

      {thread && (
        <nav className="space-y-3" aria-label="Earlier in this thread">
          <Link href={upHref ?? discussionHref(ref)} className="text-sm font-medium text-stone-500 hover:text-stone-900">
            ↑ Back up the thread
          </Link>
          {parent && !parent.deleted && (
            <Link href={upHref!} className="flex gap-3 rounded-2xl bg-white p-3 opacity-80 ring-1 ring-stone-200 transition hover:opacity-100">
              <Avatar name={parent.author?.name ?? ""} image={parent.author?.image ?? null} size="sm" />
              <p className="line-clamp-2 text-sm text-stone-600">
                <span className="font-semibold text-stone-800">{parent.author?.name}</span> {parent.body}
              </p>
            </Link>
          )}
        </nav>
      )}

      <Discussion key={threadRootId ?? "all"} target={ref} initialTree={thread ? [thread.node] : tree} isThread={!!thread} compose={compose} />
    </article>
  );
}

export async function discussionTitle(ref: TargetRef): Promise<string> {
  const target = await resolveTarget(await getDb(), ref);
  return target ? `Discussion: ${target.title}` : "Discussion";
}
