import Link from "next/link";
import type { PriorityKey } from "@/src/db/schema";
import { isSuggested, type LinkedCard } from "@/src/graph/queries";
import { META_THEME, type Theme } from "./colors";
import { ProblemTitle } from "./ProblemTitle";
import { Stars } from "./Stars";

type SubProblemCardProps = { card: LinkedCard; theme: Theme; priorityKey: PriorityKey | null };

/** One ranked sub-problem on a problem page. Suggested items are dashed and muted. */
export function SubProblemCard({ card, theme, priorityKey }: SubProblemCardProps) {
  const suggested = isSuggested(card);
  const accent = card.isMeta ? META_THEME : theme;
  return (
    <Link
      href={`/p/${card.slug}`}
      data-testid="sub-problem"
      data-priority={card.priority?.score ?? 0}
      className={`group block rounded-2xl p-4 transition hover:-translate-y-0.5 hover:shadow-md ${
        suggested ? "border-2 border-dashed border-stone-300 bg-white/60 text-stone-500" : `bg-white ring-1 ${accent.ring}`
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className={`text-lg font-semibold ${suggested ? "" : accent.text}`}>
          <ProblemTitle slug={card.slug}>{card.title}</ProblemTitle>
        </h3>
        {suggested && <span className="rounded-full bg-stone-200 px-2 py-0.5 text-xs">suggested</span>}
        {card.isMeta && !suggested && <span className={`rounded-full px-2 py-0.5 text-xs ${META_THEME.solid}`}>meta</span>}
      </div>
      <p className="mt-1 text-sm text-stone-600">{card.summary}</p>
      <div className="mt-3 flex items-baseline gap-2 text-sm">
        <span className={accent.text}>
          <Stars score={card.priority?.score ?? null} priorityKey={priorityKey} />
        </span>
        {card.priority && <span className="text-stone-500">{card.priority.justification}</span>}
      </div>
    </Link>
  );
}
