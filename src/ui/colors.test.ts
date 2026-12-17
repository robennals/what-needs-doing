import { describe, it, expect } from "vitest";
import { META_THEME, themeFor } from "@/src/ui/colors";

describe("themeFor", () => {
  it("gives each goal its own colour", () => {
    expect(themeFor("reduce-existential-risk").fill).toBe("bg-rose-600");
    expect(themeFor("improve-human-flourishing").fill).toBe("bg-amber-400");
  });

  it("makes meta purple", () => {
    expect(themeFor("meta")).toBe(META_THEME);
  });

  it("falls back to neutral for no colour or an unknown goal", () => {
    expect(themeFor(null).solid).toContain("stone");
    expect(themeFor("not-a-goal").solid).toContain("stone");
  });
});
