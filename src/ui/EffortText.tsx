import { formatPeople, formatRatio, formatUsdPerYear, type UnderServed } from "@/src/graph/effort";
import type { Effort } from "@/src/graph/queries";

/** "$180M a year · 1,200 people": the figures an estimate has. */
export function effortSummary(effort: Effort): string {
  return [effort.usdPerYear !== null && `${formatUsdPerYear(effort.usdPerYear)} a year`, effort.people !== null && formatPeople(effort.people)]
    .filter(Boolean)
    .join(" · ");
}

/** An estimate with sources is cited; one without is our rough guess. */
export const isCited = (effort: Effort) => effort.sources.length > 0;

/** Marks figures as cited (solid) or our rough guess (dashed), so the two never look alike. */
export function CitedMark({ effort }: { effort: Effort }) {
  return isCited(effort) ? (
    <span className="rounded-full bg-stone-800 px-1.5 py-px text-[11px] font-medium whitespace-nowrap text-white">cited</span>
  ) : (
    <span className="rounded-full border border-dashed border-stone-400 px-1.5 text-[11px] font-medium whitespace-nowrap text-stone-500">
      rough guess
    </span>
  );
}

type EffortLineProps = { effort: Effort; className: string };

/** One line of figures with its cited/guess mark, for cards and lists. */
export function EffortLine({ effort, className }: EffortLineProps) {
  return (
    <p data-testid="effort" data-cited={isCited(effort)} className={`flex flex-wrap items-center gap-x-2 ${className}`}>
      <span>{effortSummary(effort)}</span>
      <CitedMark effort={effort} />
    </p>
  );
}

/** "Gets about 1/100 of the money going to Limit climate change, which matters less for Reduce Existential Risk." */
export function underServedSentence(underServed: UnderServed, parentTitle: string): string {
  const ratio = formatRatio(underServed.ratio);
  const than = underServed.comparedWith.title;
  const gets =
    underServed.measure === "money"
      ? `Gets about ${ratio} of the money going to ${than}`
      : `Has about ${ratio} as many people working on it as ${than}`;
  return `${gets}, which matters less for ${parentTitle}.`;
}

type UnderServedBadgeProps = { underServed: UnderServed; parentTitle: string };

/** A small badge whose hover text says what it's compared with; screen readers hear the comparison too. */
export function UnderServedBadge({ underServed, parentTitle }: UnderServedBadgeProps) {
  return (
    <span
      data-testid="under-served"
      title={underServedSentence(underServed, parentTitle)}
      className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium whitespace-nowrap text-amber-900 ring-1 ring-amber-300"
    >
      Under-served
      <span className="sr-only">: {underServedSentence(underServed, parentTitle)}</span>
    </span>
  );
}
