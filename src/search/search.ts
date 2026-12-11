import type { ColorKey } from "@/src/graph/queries";

/** One searchable thing: a problem or an organization. */
export type SearchEntry = {
  kind: "problem" | "organization";
  slug: string;
  title: string;
  summary: string;
  href: string;
  colorKey: ColorKey;
};

/** Lower case, accents stripped, split into words. */
function words(text: string): string[] {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

/** How well one query word matches: a whole title word, the start of one, the start of a summary word, or not at all. */
function wordScore(token: string, titleWords: string[], summaryWords: string[]): number {
  if (titleWords.includes(token)) return 4;
  if (titleWords.some((w) => w.startsWith(token))) return 3;
  if (summaryWords.some((w) => w.startsWith(token))) return 1;
  return 0;
}

export type SearchResults = { problems: SearchEntry[]; organizations: SearchEntry[] };

/**
 * Entries matching every word of the query: problems, then organizations,
 * each best first and capped separately so organization names can't crowd out
 * the topics. A word matches the start of a word in the title or summary;
 * title matches count for more, and a title that starts with the query comes
 * first. Ties go to shorter titles.
 */
export function searchEntries(entries: SearchEntry[], query: string, limits = { problems: 6, organizations: 4 }): SearchResults {
  const ranked = rank(entries, query);
  return {
    problems: ranked.filter((e) => e.kind === "problem").slice(0, limits.problems),
    organizations: ranked.filter((e) => e.kind === "organization").slice(0, limits.organizations),
  };
}

function rank(entries: SearchEntry[], query: string): SearchEntry[] {
  const tokens = words(query);
  if (tokens.length === 0) return [];
  const scored = entries.flatMap((entry) => {
    const titleWords = words(entry.title);
    const summaryWords = words(entry.summary);
    let score = 0;
    for (const token of tokens) {
      const s = wordScore(token, titleWords, summaryWords);
      if (s === 0) return [];
      score += s;
    }
    if (titleWords.join(" ").startsWith(tokens.join(" "))) score += 5;
    return [{ entry, score }];
  });
  return scored
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.entry.title.length - b.entry.title.length ||
        a.entry.title.localeCompare(b.entry.title),
    )
    .map((s) => s.entry);
}
