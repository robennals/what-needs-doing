import type { PriorityKey } from "@/src/db/schema";
import { isSuggested, type LinkedCard } from "@/src/graph/queries";
import { META_THEME, type Theme } from "./colors";
import { MorphBox, MorphLink, MorphSource, MorphTitle } from "./morph";
import { problemKey } from "./morphKeys";
import { UnderServedBadge } from "./EffortText";
import { SizeLine } from "./ProblemSize";
import { Stars } from "./Stars";

type SubProblemCardProps = { card: LinkedCard; theme: Theme; parentTitle: string; priorityKey: PriorityKey | null };

/** One ranked sub-problem on a problem page. Suggested items are dashed and muted. */
export function SubProblemCard({ card, theme, parentTitle, priorityKey }: SubProblemCardProps) {
  const suggested = isSuggested(card);
  const accent = card.isMeta ? META_THEME : theme;
  return (
    <MorphSource id={`card-${card.slug}`} morphKey={problemKey(card.slug)} isDefault>
      <MorphLink
        href={`/p/${card.slug}`}
        data-testid="sub-problem"
        data-priority={card.priority?.score ?? 0}
        className={`group relative block p-4 transition hover:-translate-y-0.5 motion-reduce:hover:translate-y-0 ${suggested ? "text-stone-600" : ""}`}
      >
        <MorphBox
          morphKey={problemKey(card.slug)}
          className={`rounded-2xl transition group-hover:shadow-md ${
            suggested ? "border-2 border-dashed border-stone-300 bg-white/60" : `bg-white ring-1 ${accent.ring}`
          }`}
        />
        <div className="relative flex items-start justify-between gap-3">
          <h3 className={`text-lg font-semibold ${suggested ? "" : accent.text}`}>
            <MorphTitle morphKey={problemKey(card.slug)}>{card.title}</MorphTitle>
          </h3>
          {card.underServed && (
            <span className="vt-arrive">
              <UnderServedBadge underServed={card.underServed} parentTitle={parentTitle} />
            </span>
          )}
          {suggested && <span className="vt-arrive rounded-full bg-stone-200 px-2 py-0.5 text-xs">suggested</span>}
          {card.isMeta && !suggested && <span className={`vt-arrive rounded-full px-2 py-0.5 text-xs ${META_THEME.solid}`}>meta</span>}
        </div>
        <p className="vt-arrive relative mt-1 text-sm text-stone-600">{card.summary}</p>
        <SizeLine magnitude={card.magnitude} effort={card.effort} className="vt-arrive relative mt-2" />
        <div data-testid="priority-line" className="vt-arrive relative mt-3 flex items-baseline gap-2 text-sm">
          <span className={`shrink-0 ${accent.text}`}>
            <Stars score={card.priority?.score ?? null} priorityKey={priorityKey} />
          </span>
          {/* One line like the size line; the full explanation is on the sub-problem's own page, under "Why it matters". */}
          {card.priority && (
            <span title={card.priority.justification} className="min-w-0 truncate text-stone-500">
              {card.priority.justification}
            </span>
          )}
        </div>
      </MorphLink>
    </MorphSource>
  );
}
