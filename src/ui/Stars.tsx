import type { PriorityKey } from "@/src/db/schema";
import { scoreLabel } from "@/src/graph/scores";

const STARS = [1, 2, 3, 4, 5];

type StarsProps = { score: number | null; priorityKey?: PriorityKey | null };

/**
 * A 1–5 priority as stars; hovering shows what that level means for this parent,
 * and screen readers hear both ("4 of 5: major"). Unfilled stars are outlines
 * rather than a faint colour, so the five-star scale stays visible to everyone.
 */
export function Stars({ score, priorityKey }: StarsProps) {
  if (score === null) return <span className="text-xs text-stone-600">Not yet rated</span>;
  const label = scoreLabel(score, priorityKey);
  return (
    <span role="img" aria-label={`${score} of 5: ${label}`} title={label} className="shrink-0 whitespace-nowrap tracking-tight">
      {STARS.map((s) => (s <= score ? "★" : "☆"))}
    </span>
  );
}
