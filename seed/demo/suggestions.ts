import type { SuggestionKind } from "@/src/db/schema";
import type { DemoAccountId } from "./accounts";

/** A demo suggestion on a problem page; `ago` is minutes before the server started. */
export type DemoSuggestion = { problem: string; kind: SuggestionKind; by: DemoAccountId; ago: number; title: string; url?: string; body: string };

const DAY = 24 * 60;

/** Pending suggestions on one page, so local mode shows both kinds folded away. */
export const DEMO_SUGGESTIONS: DemoSuggestion[] = [
  {
    problem: "loneliness",
    kind: "sub_problem",
    by: "demo-sam",
    ago: 2 * DAY,
    title: "Design housing that brings neighbours together",
    body: "Shared courtyards, kitchens and laundries give neighbours everyday reasons to meet. Cohousing residents report much less loneliness.",
  },
  {
    problem: "loneliness",
    kind: "organization",
    by: "demo-priya",
    ago: DAY,
    title: "The Cares Family",
    url: "https://thecaresfamily.org.uk/",
    body: "Runs social clubs in London and Manchester that bring older and younger neighbours together.",
  },
];
