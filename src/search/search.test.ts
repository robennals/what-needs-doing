import { describe, it, expect } from "vitest";
import { searchEntries, type SearchEntry } from "./search";

const problem = (slug: string, title: string, summary = ""): SearchEntry => ({
  kind: "problem",
  slug,
  title,
  summary,
  href: `/p/${slug}`,
  colorKey: null,
});
const org = (slug: string, title: string, summary = ""): SearchEntry => ({ ...problem(slug, title, summary), kind: "organization", href: `/o/${slug}` });

const entries = [
  problem("affordable-housing", "Make housing affordable", "Ensure everyone has decent, affordable housing."),
  problem("end-homelessness", "End homelessness", "Get everyone into a stable home."),
  problem("zoning-reform", "Reform zoning so more homes can be built", "Let cities build the housing people need."),
  problem("ai-safety", "Make advanced AI safe", "Ensure powerful AI systems remain safe."),
  org("habitat-for-humanity", "Habitat for Humanity", "Builds and repairs homes."),
  problem("eradicate-malaria", "Eradicate malaria", "End a disease that kills 600,000 people a year."),
];
const slugs = (query: string) => {
  const { problems, organizations } = searchEntries(entries, query);
  return [...problems, ...organizations].map((e) => e.slug);
};

describe("searchEntries", () => {
  it("matches the start of words in titles before summaries", () => {
    expect(slugs("hous")).toEqual(["affordable-housing", "zoning-reform"]);
  });

  it("requires every word of the query to match", () => {
    expect(slugs("housing afford")).toEqual(["affordable-housing"]);
    expect(slugs("housing malaria")).toEqual([]);
  });

  it("ignores case, accents and punctuation", () => {
    expect(slugs("MALÁRIA!")).toEqual(["eradicate-malaria"]);
  });

  it("finds organizations too, listed separately after the problems", () => {
    expect(searchEntries(entries, "homes")).toEqual({
      problems: [entries[2]],
      organizations: [entries[4]],
    });
    expect(slugs("habitat")).toEqual(["habitat-for-humanity"]);
  });

  it("puts a title that starts with the query first", () => {
    expect(slugs("end")).toEqual(["end-homelessness", "eradicate-malaria"]);
  });

  it("returns nothing for an empty query and caps each kind of result", () => {
    expect(slugs("  ")).toEqual([]);
    const capped = searchEntries(entries, "e", { problems: 2, organizations: 0 });
    expect(capped.problems).toHaveLength(2);
    expect(capped.organizations).toEqual([]);
  });
});
