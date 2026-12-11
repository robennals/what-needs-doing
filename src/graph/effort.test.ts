import { describe, it, expect } from "vitest";
import { formatPeople, formatRatio, formatUsdPerYear, underServedAmong, type Sibling } from "./effort";

const sib = (slug: string, stars: number | null, usdPerYear: number | null, people: number | null = null): Sibling => ({
  slug,
  title: slug.toUpperCase(),
  stars,
  effort: usdPerYear === null && people === null ? null : { usdPerYear, people },
});

describe("underServedAmong", () => {
  it("flags a sub-problem when a less important sibling gets at least 10x its money", () => {
    const result = underServedAmong([sib("big", 2, 1e9), sib("small", 5, 1e7), sib("mid", 4, null)]);
    expect([...result]).toEqual([["small", { comparedWith: { slug: "big", title: "BIG" }, measure: "money", ratio: 100 }]]);
  });

  it("does not flag when the better-funded sibling matters as much or more", () => {
    expect(underServedAmong([sib("a", 4, 1e9), sib("b", 4, 1e6), sib("c", 5, 1e10)]).size).toBe(0);
  });

  it("does not flag a gap under 10x", () => {
    expect(underServedAmong([sib("a", 2, 9e6), sib("b", 5, 1e6)]).size).toBe(0);
  });

  it("names the starkest gap when several siblings qualify", () => {
    const result = underServedAmong([sib("a", 1, 1e9), sib("b", 2, 1e10), sib("c", 5, 1e6)]);
    expect(result.get("c")?.comparedWith.slug).toBe("b");
  });

  it("compares people when either side lacks a money figure", () => {
    const result = underServedAmong([sib("a", 2, 1e9, 5000), sib("b", 4, null, 100)]);
    expect(result.get("b")).toEqual({ comparedWith: { slug: "a", title: "A" }, measure: "people", ratio: 50 });
  });

  it("ignores unrated siblings on either side", () => {
    expect(underServedAmong([sib("a", null, 1e9), sib("b", 5, 1e6)]).size).toBe(0);
    expect(underServedAmong([sib("a", 2, 1e9), sib("b", null, 1e6)]).size).toBe(0);
  });
});

describe("formatting", () => {
  it("rounds money to one or two significant figures with a unit", () => {
    expect(formatUsdPerYear(2_340_000_000_000)).toBe("$2.3T");
    expect(formatUsdPerYear(180_000_000)).toBe("$180M");
    expect(formatUsdPerYear(45_600_000)).toBe("$46M");
    expect(formatUsdPerYear(1_000_000_000)).toBe("$1B");
    expect(formatUsdPerYear(7_500)).toBe("$7.5K");
  });

  it("rounds people the same way", () => {
    expect(formatPeople(1)).toBe("1 person");
    expect(formatPeople(1234)).toBe("1,200 people");
    expect(formatPeople(2_500_000)).toBe("2.5M people");
  });

  it("rounds a ratio to one significant figure", () => {
    expect(formatRatio(12)).toBe("1/10");
    expect(formatRatio(1234)).toBe("1/1,000");
    expect(formatRatio(270)).toBe("1/300");
  });
});
