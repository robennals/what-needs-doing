import { describe, it, expect } from "vitest";
import { goalTheme, META_THEME, problemTheme } from "@/src/ui/colors";

const sub = { slug: "s", isGoal: false, isMeta: false };

describe("problemTheme", () => {
  it("gives a goal its own colour", () => {
    expect(problemTheme({ slug: "advance-knowledge", isGoal: true, isMeta: false }, [])).toBe(goalTheme("advance-knowledge"));
  });

  it("makes meta problems purple whatever their parents", () => {
    expect(problemTheme({ ...sub, isMeta: true }, [{ slug: "advance-knowledge", isGoal: true }])).toBe(META_THEME);
  });

  it("gives a sub-problem its first goal parent's colour", () => {
    const parents = [{ slug: "some-problem", isGoal: false }, { slug: "expand-opportunity", isGoal: true }, { slug: "advance-knowledge", isGoal: true }];
    expect(problemTheme(sub, parents)).toBe(goalTheme("expand-opportunity"));
  });

  it("falls back to neutral when no parent is a goal", () => {
    expect(problemTheme(sub, [{ slug: "x", isGoal: false }]).solid).toContain("stone");
  });
});
