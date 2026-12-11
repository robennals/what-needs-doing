import { describe, it, expect } from "vitest";
import { scoreLabel } from "@/src/graph/scores";

describe("scoreLabel", () => {
  it("uses the generic label when there is no key", () => {
    expect([1, 2, 3, 4, 5].map((s) => scoreLabel(s))).toEqual(["minor", "modest", "significant", "major", "critical"]);
  });

  it("uses the problem's own key when it has one for that level", () => {
    expect(scoreLabel(5, { 5: "removes an extinction pathway" })).toBe("removes an extinction pathway");
    expect(scoreLabel(2, { 5: "removes an extinction pathway" })).toBe("modest");
  });
});
