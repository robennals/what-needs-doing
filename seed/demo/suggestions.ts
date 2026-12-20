import type { ResolutionLink, ResolutionOutcome, SuggestionKind } from "@/src/db/schema";
import type { DemoAccountId } from "./accounts";

/** The editors' reply to a demo suggestion or comment; `ago` is minutes before the server started. */
export type DemoResolution = { outcome: ResolutionOutcome; reply: string; links?: ResolutionLink[]; ago: number };

/** A demo suggestion on a problem page; `ago` is minutes before the server started. */
export type DemoSuggestion = {
  problem: string;
  kind: SuggestionKind;
  by: DemoAccountId;
  ago: number;
  title: string;
  url?: string;
  body: string;
  resolved?: DemoResolution;
};

const DAY = 24 * 60;

/** Suggestions on one page, so local mode shows both kinds folded away, open and resolved. */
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
  {
    problem: "loneliness",
    kind: "sub_problem",
    by: "demo-tom",
    ago: 6 * DAY,
    title: "Make housing affordable near friends and family",
    body: "People move away from everyone they know to find rent they can pay. Cheaper housing would let them stay.",
    resolved: {
      outcome: "added",
      reply: "Thanks: the map already covers this, so we've linked it from here rather than adding a near-duplicate.",
      links: [{ kind: "problem", slug: "affordable-housing" }],
      ago: 4 * DAY,
    },
  },
  {
    problem: "loneliness",
    kind: "sub_problem",
    by: "demo-maya",
    ago: 5 * DAY,
    title: "A national loneliness hotline",
    body: "Phone lines staffed around the clock, so anyone feeling isolated has someone to talk to.",
    resolved: {
      outcome: "not_added",
      reply: "Not added: helplines like this already exist in many countries, and the evidence that they reduce loneliness over time is thin. The map favours changes that help people build lasting connections.",
      ago: 3 * DAY,
    },
  },
];
