import type { PriorityKey } from "@/src/db/schema";

const GENERIC_LABELS = ["minor", "modest", "significant", "major", "critical"] as const;

/** What a 1–5 score means: the problem's own key if it defines this level, else the generic label. */
export function scoreLabel(score: number, key?: PriorityKey | null): string {
  return key?.[score as keyof PriorityKey] ?? GENERIC_LABELS[score - 1];
}
