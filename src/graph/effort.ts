/** Current effort on problems, and which sub-problems get far less of it than their importance suggests. */

export type EffortFigures = { usdPerYear: number | null; people: number | null };

/** One sub-problem of a parent, as the under-served rule sees it. */
export type Sibling = { slug: string; title: string; stars: number | null; effort: EffortFigures | null };

/** Why a sub-problem is under-served: a less important sibling gets `ratio` times as much. */
export type UnderServed = {
  comparedWith: { slug: string; title: string };
  measure: "money" | "people";
  ratio: number;
};

/** How far apart two siblings' effort must be before the smaller one counts as under-served. */
const GAP = 10;

/** How many times more effort `other` gets than `self`: money if both have it, else people. */
function effortRatio(self: EffortFigures, other: EffortFigures): { measure: UnderServed["measure"]; ratio: number } | null {
  if (self.usdPerYear !== null && other.usdPerYear !== null) return { measure: "money", ratio: other.usdPerYear / self.usdPerYear };
  if (self.people !== null && other.people !== null) return { measure: "people", ratio: other.people / self.people };
  return null;
}

/**
 * Siblings (sub-problems of one parent) that are under-served: some sibling
 * with fewer stars gets at least 10x their effort. Stars only compare within
 * one parent, so this never looks across parents. Names the starkest gap.
 */
export function underServedAmong(siblings: Sibling[]): Map<string, UnderServed> {
  const result = new Map<string, UnderServed>();
  for (const self of siblings) {
    if (self.stars === null || !self.effort) continue;
    for (const other of siblings) {
      if (other.stars === null || other.stars >= self.stars || !other.effort) continue;
      const gap = effortRatio(self.effort, other.effort);
      if (!gap || gap.ratio < GAP) continue;
      const current = result.get(self.slug);
      if (!current || gap.ratio > current.ratio)
        result.set(self.slug, { comparedWith: { slug: other.slug, title: other.title }, ...gap });
    }
  }
  return result;
}

/** Round to `digits` significant figures. */
const roundTo = (n: number, digits: number) => Number(n.toPrecision(digits));

/** A compact number: 2 significant figures with K/M/B/T. */
function compact(n: number): string {
  const units: [number, string][] = [[1e12, "T"], [1e9, "B"], [1e6, "M"], [1e3, "K"]];
  for (const [size, unit] of units) if (n >= size) return `${roundTo(n / size, 2)}${unit}`;
  return String(roundTo(n, 2));
}

export function formatUsdPerYear(usd: number): string {
  return `$${compact(usd)}`;
}

/** People below a million are written out ("1,200 people"); a million and up are compact ("2.5M people"). */
export function formatPeople(people: number): string {
  if (people === 1) return "1 person";
  const rounded = roundTo(people, 2);
  return `${rounded >= 1e6 ? compact(rounded) : rounded.toLocaleString("en-US")} people`;
}

/** "1/1,000": how much the under-served side gets, to one significant figure. */
export function formatRatio(ratio: number): string {
  return `1/${roundTo(ratio, 1).toLocaleString("en-US")}`;
}
