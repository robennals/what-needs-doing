import type { ColorKey } from "@/src/graph/queries";

/** Colour themes. Each goal owns one, meta problems share one; the queries decide which a problem uses. */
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

const GOAL_THEMES: Record<string, Theme> = {
  "reduce-existential-risk": t("bg-rose-600", "text-white", "bg-rose-50", "ring-rose-200", "text-rose-700"),
  "prevent-human-suffering": t("bg-orange-500", "text-white", "bg-orange-50", "ring-orange-200", "text-orange-700"),
  "improve-human-flourishing": t("bg-amber-400", "text-amber-950", "bg-amber-50", "ring-amber-200", "text-amber-800"),
  "protect-the-natural-world": t("bg-emerald-600", "text-white", "bg-emerald-50", "ring-emerald-200", "text-emerald-700"),
  "reduce-animal-suffering": t("bg-lime-500", "text-lime-950", "bg-lime-50", "ring-lime-200", "text-lime-800"),
  "advance-knowledge": t("bg-sky-600", "text-white", "bg-sky-50", "ring-sky-200", "text-sky-700"),
  "strengthen-institutions-and-governance": t("bg-indigo-600", "text-white", "bg-indigo-50", "ring-indigo-200", "text-indigo-700"),
  "expand-opportunity": t("bg-teal-500", "text-white", "bg-teal-50", "ring-teal-200", "text-teal-700"),
};

export const META_THEME = t("bg-fuchsia-600", "text-white", "bg-fuchsia-50", "ring-fuchsia-200", "text-fuchsia-700");
const FALLBACK_THEME = t("bg-stone-600", "text-white", "bg-stone-100", "ring-stone-200", "text-stone-700");

/** The theme for a problem's colour key: a goal's own colour, purple for meta, neutral otherwise. */
export function themeFor(colorKey: ColorKey): Theme {
  if (colorKey === "meta") return META_THEME;
  return (colorKey && GOAL_THEMES[colorKey]) || FALLBACK_THEME;
}
