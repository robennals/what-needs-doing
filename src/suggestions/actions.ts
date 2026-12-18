"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { getCurrentUser } from "@/src/auth/session";
import { getDb } from "@/src/db/client";
import { tellAdminAboutSuggestion } from "@/src/email/admin";
import { suggestFor, type SuggestionInput, type SuggestResult } from "./service";

export async function suggest(input: SuggestionInput): Promise<SuggestResult> {
  const db = await getDb();
  const result = await suggestFor(db, await getCurrentUser(), input);
  if (!result.ok) return result;
  const id = result.suggestion.id;
  // Sent after the response, so suggesting doesn't wait on the email service.
  after(() => tellAdminAboutSuggestion(db, id));
  // The page is cached until something changes it; this is that change, so others see the suggestion on their next load.
  if (!result.hiddenReason) revalidatePath(`/p/${input.problemSlug}`);
  return result;
}
