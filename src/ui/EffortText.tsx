import { formatPeople, formatRatio, formatUsdPerYear, type UnderServed } from "@/src/graph/effort";
import type { Effort } from "@/src/graph/queries";

/** "≈ $180M a year · ≈ 1,200 people": the figures an estimate has. */
export function effortSummary(effort: Effort): string {
  return [
    effort.usdPerYear !== null && `≈ ${formatUsdPerYear(effort.usdPerYear)} a year`,
    effort.people !== null && `≈ ${formatPeople(effort.people)}`,
  ]
    .filter(Boolean)
    .join(" · ");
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

/** A small badge whose hover text says what it's compared with. */
export function UnderServedBadge({ underServed, parentTitle }: UnderServedBadgeProps) {
  return (
    <span
      data-testid="under-served"
      title={underServedSentence(underServed, parentTitle)}
      className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium whitespace-nowrap text-amber-900 ring-1 ring-amber-300"
    >
      Under-served
    </span>
  );
}
