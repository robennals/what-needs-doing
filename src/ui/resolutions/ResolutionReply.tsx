import Link from "next/link";
import type { ResolutionView } from "@/src/resolutions/queries";
import { RelativeTime } from "@/src/ui/comments/RelativeTime";

const OUTCOME = { added: "Added", not_added: "Not added" } as const;

/** "Added" or "Not added", as a small badge. */
export function OutcomeBadge({ outcome }: { outcome: ResolutionView["outcome"] }) {
  const colour = outcome === "added" ? "bg-emerald-100 text-emerald-900" : "bg-stone-200 text-stone-800";
  return <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${colour}`}>{OUTCOME[outcome]}</span>;
}

type Props = {
  resolution: ResolutionView;
  /** Show the outcome badge in the heading (comments; a suggestion card shows it beside its title instead). */
  withBadge?: boolean;
  /** Leave out the links, for places that are a link already (the comment preview). */
  withoutLinks?: boolean;
};

/** The editors' public reply to a member's suggestion or comment: what we did, why, and where to look. */
export function ResolutionReply({ resolution, withBadge = false, withoutLinks = false }: Props) {
  return (
    <div data-testid="resolution-reply" className="mt-3 rounded-xl bg-white px-3 py-2.5 text-sm text-stone-700 ring-1 ring-stone-200">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-stone-500">
        <span className="font-semibold text-stone-700">Reply from the editors</span>
        <span aria-hidden>·</span>
        <RelativeTime iso={resolution.resolvedAt} />
        {withBadge && <OutcomeBadge outcome={resolution.outcome} />}
      </p>
      <p className="mt-1 whitespace-pre-line">{resolution.reply}</p>
      {!withoutLinks && resolution.links.length > 0 && (
        <ul className="mt-1.5 space-y-0.5">
          {resolution.links.map((link) => (
            <li key={link.href}>
              <Link href={link.href} className="font-medium text-stone-900 underline-offset-2 hover:underline">
                → {link.title}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
