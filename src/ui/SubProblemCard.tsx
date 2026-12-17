import type { PriorityKey } from "@/src/db/schema";
import { isSuggested, type LinkedCard } from "@/src/graph/queries";
import { META_THEME, type Theme } from "./colors";
import { MorphBox, MorphLink, MorphSource, MorphTitle } from "./morph";
import { problemKey } from "./morphKeys";
import { EffortLine, UnderServedBadge } from "./EffortText";
import { MagnitudeTag } from "./MagnitudeTag";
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
        className={`group relative block p-4 transition hover:-translate-y-0.5 motion-reduce:hover:translate-y-0 ${suggested ? "text-stone-500" : ""}`}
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
        {card.magnitude && <MagnitudeTag magnitude={card.magnitude} className="vt-arrive relative mt-2" />}
        <div className="vt-arrive relative mt-3 flex items-baseline gap-2 text-sm">
          <span className={accent.text}>
            <Stars score={card.priority?.score ?? null} priorityKey={priorityKey} />
          </span>
          {card.priority && <span className="text-stone-500">{card.priority.justification}</span>}
        </div>
        {card.effort && <EffortLine effort={card.effort} className="vt-arrive relative mt-2 text-xs text-stone-600" />}
      </MorphLink>
    </MorphSource>
  );
}
