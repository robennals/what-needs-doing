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
      <header className="relative p-6 sm:p-8">
        <MorphBox morphKey={key} className={`rounded-3xl ring-1 ${theme ? `${theme.soft} ${theme.ring}` : "bg-stone-100 ring-stone-200"}`} />
        <div className="relative">
          <Link href={target.href} className="vt-arrive text-sm font-medium text-stone-500 hover:text-stone-900">
            ← Back to {target.kind === "problem" ? "the problem" : "the organization"}
          </Link>
          <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
            <h1 className={`text-2xl font-bold tracking-tight sm:text-3xl ${theme?.text ?? "text-stone-900"}`}>
              <MorphTitle morphKey={key}>{target.title}</MorphTitle>
            </h1>
            <HeartButton target={ref} title={target.title} following={following} className="vt-arrive" />
          </div>
          <p className="vt-arrive mt-1 text-sm text-stone-500">
            Discussion · {count} comment{count === 1 ? "" : "s"}
          </p>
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
