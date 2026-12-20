import type { ResolutionOutcome } from "@/src/db/schema";

/** How each outcome is named to members, on the page, in email and on the command line. Safe to import from client code. */
export const OUTCOME_LABEL: Record<ResolutionOutcome, string> = { added: "Added", not_added: "Not added" };
