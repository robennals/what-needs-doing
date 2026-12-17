"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/src/auth/session";
import { getDb } from "@/src/db/client";
import { suggestFor, type SuggestionInput, type SuggestResult } from "./service";

export async function suggest(input: SuggestionInput): Promise<SuggestResult> {
  const result = await suggestFor(await getDb(), await getCurrentUser(), input);
  // The page is pre-built; rebuild it so others see the suggestion without waiting for the next revalidation.
  if (result.ok && !result.hiddenReason) revalidatePath(`/p/${input.problemSlug}`);
  return result;
}
