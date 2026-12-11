import { scoreLabel } from "@/src/graph/scores";
import type { PriorityKey } from "@/src/db/schema";

const DOTS = [1, 2, 3, 4, 5];

/** A 1–5 score as filled dots plus its meaning, or "not yet rated". */
export function ScoreBadge({ score, kind, priorityKey }: { score: number | null; kind: "Priority" | "Severity"; priorityKey?: PriorityKey | null }) {
  if (score === null) return <span className="text-xs text-stone-400">{kind}: not yet rated</span>;
  return (
    <span className="inline-flex items-center gap-1.5 text-xs" title={`${kind} ${score} of 5`}>
      <span className="font-medium text-stone-600">{kind}</span>
      <span aria-hidden className="flex gap-0.5">
        {DOTS.map((d) => (
          <span key={d} className={`h-1.5 w-1.5 rounded-full ${d <= score ? "bg-current" : "bg-stone-300"}`} />
        ))}
      </span>
      <span className="sr-only">{score} of 5</span>
      <span className="text-stone-600">{scoreLabel(score, priorityKey)}</span>
    </span>
  );
}
