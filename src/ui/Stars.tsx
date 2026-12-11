import type { PriorityKey } from "@/src/db/schema";
import { scoreLabel } from "@/src/graph/scores";

const STARS = [1, 2, 3, 4, 5];

type StarsProps = { score: number | null; priorityKey?: PriorityKey | null };

/** A 1–5 priority as stars; hovering shows what that level means for this parent. */
export function Stars({ score, priorityKey }: StarsProps) {
  if (score === null) return <span className="text-xs text-stone-400">Not yet rated</span>;
  return (
    <span role="img" aria-label={`${score} of 5`} title={scoreLabel(score, priorityKey)} className="shrink-0 whitespace-nowrap tracking-tight">
      {STARS.map((s) => (
        <span key={s} className={s <= score ? "" : "text-stone-300"}>
          ★
        </span>
      ))}
    </span>
  );
}
