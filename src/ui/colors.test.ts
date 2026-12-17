import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { APCAcontrast, sRGBtoY } from "apca-w3";
import { clampRgb, converter, wcagContrast } from "culori";
import { describe, it, expect } from "vitest";
import { ALL_THEMES, META_THEME, themeFor } from "@/src/ui/colors";

describe("themeFor", () => {
  it("gives each goal its own colour", () => {
    expect(themeFor("reduce-existential-risk").fill).toBe("bg-rose-700");
    expect(themeFor("improve-human-flourishing").fill).toBe("bg-sky-700");
  });

  it("makes meta purple", () => {
    expect(themeFor("meta")).toBe(META_THEME);
  });

  it("falls back to neutral for no colour or an unknown goal", () => {
    expect(themeFor(null).solid).toContain("stone");
    expect(themeFor("not-a-goal").solid).toContain("stone");
  });
});

/** Tailwind's palette, e.g. "rose-700" → "oklch(51.4% 0.222 16.935)", read from the installed Tailwind so tests match what ships. */
const palette = new Map(
  [...readFileSync(createRequire(import.meta.url).resolve("tailwindcss/theme.css"), "utf8").matchAll(/--color-([a-z]+-\d+|white): ([^;]+);/g)].map(
    ([, name, value]) => [name, value],
  ),
);
function colourOf(className: string): string {
  const colour = palette.get(className.replace(/^(bg|text)-/, ""));
  if (!colour) throw new Error(`${className} is not a Tailwind palette colour`);
  return colour;
}

const toRgb = converter("rgb");
/** APCA's lightness contrast (Lc) of text on a background; its sign only says which is lighter. */
function apcaContrast(text: string, background: string): number {
  const luminance = (colour: string) => {
    const rgb = toRgb(colour);
    if (!rgb) throw new Error(`can't read ${colour} as a colour`);
    const { r, g, b } = clampRgb(rgb);
    const to8Bit = (channel: number) => Math.round(channel * 255);
    return sRGBtoY([to8Bit(r), to8Bit(g), to8Bit(b)]);
  };
  // APCAcontrast returns a string only when asked to round to some decimal places; this call doesn't ask.
  return Math.abs(Number(APCAcontrast(luminance(text), luminance(background))));
}

describe("theme contrast", () => {
  // Card summaries are 14px regular text. WCAG 2 asks 4.5:1, but overrates dark text on mid-tone colours,
  // so APCA must agree too: Lc 75 is its recommended minimum for body text.
  it.each(ALL_THEMES.map((theme) => [theme.fill, theme]))("text on %s is readable by WCAG 2 (4.5:1) and APCA (Lc 75)", (_, theme) => {
    expect(wcagContrast(colourOf(theme.onFill), colourOf(theme.fill))).toBeGreaterThanOrEqual(4.5);
    expect(apcaContrast(colourOf(theme.onFill), colourOf(theme.fill))).toBeGreaterThanOrEqual(75);
  });

  it("puts white text on every fill, so cards look alike", () => {
    expect(new Set(ALL_THEMES.map((theme) => theme.onFill))).toEqual(new Set(["text-white"]));
  });
});
