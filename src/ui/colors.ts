import type { ColorKey } from "@/src/graph/queries";

/** Colour themes. Each goal owns one, meta problems (and the meta goal) share one; the queries decide which a problem uses. */
export type Theme = {
  /** Strong background colour, e.g. a goal card. */
  fill: string;
  /** Text colour that reads on `fill`. */
  onFill: string;
  /** `fill` and `onFill` together, for badges and pills. */
  solid: string;
  soft: string;
  ring: string;
  text: string;
};

const t = (fill: string, onFill: string, soft: string, ring: string, text: string): Theme => ({
  fill,
  onFill,
  solid: `${fill} ${onFill}`,
  soft,
  ring,
  text,
});

// Every fill is a dark shade with white text on top, so all cards read the same way and every pair is easy to
// read by both WCAG 2 (4.5:1) and APCA (Lc 75); colors.test.ts checks this. No yellow: it can't carry white text,
// and a yellow dark enough to is brown, which reads as orange.
const GOAL_THEMES: Record<string, Theme> = {
  "reduce-existential-risk": t("bg-rose-700", "text-white", "bg-rose-50", "ring-rose-200", "text-rose-700"),
  "prevent-human-suffering": t("bg-orange-700", "text-white", "bg-orange-50", "ring-orange-200", "text-orange-700"),
  "improve-human-flourishing": t("bg-sky-700", "text-white", "bg-sky-50", "ring-sky-200", "text-sky-700"),
  "protect-the-natural-world": t("bg-emerald-700", "text-white", "bg-emerald-50", "ring-emerald-200", "text-emerald-700"),
  "reduce-animal-suffering": t("bg-lime-700", "text-white", "bg-lime-50", "ring-lime-200", "text-lime-800"),
};

export const META_THEME = t("bg-fuchsia-700", "text-white", "bg-fuchsia-50", "ring-fuchsia-200", "text-fuchsia-700");
const FALLBACK_THEME = t("bg-stone-600", "text-white", "bg-stone-100", "ring-stone-200", "text-stone-700");

export const ALL_THEMES: Theme[] = [...Object.values(GOAL_THEMES), META_THEME, FALLBACK_THEME];

/** The theme for a problem's colour key: a goal's own colour, purple for meta, neutral otherwise. */
export function themeFor(colorKey: ColorKey): Theme {
  if (colorKey === "meta") return META_THEME;
  return (colorKey && GOAL_THEMES[colorKey]) || FALLBACK_THEME;
}
