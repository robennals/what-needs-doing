import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { isLocalMode } from "@/src/env";
import { MODERATION_POLICY, NAME_POLICY_NOTE, PHOTO_POLICY_NOTE } from "./policy";

const MODEL = "claude-haiku-5-5";

const VerdictSchema = z.object({
  verdict: z.enum(["fine", "mild", "severe"]),
  reason: z.string(),
});
export type Verdict = z.infer<typeof VerdictSchema>;
export type PhotoType = "image/jpeg" | "image/png" | "image/webp";

/** The abuse check couldn't run; the caller should ask the person to try again. */
export class ModerationUnavailableError extends Error {
  constructor(cause: unknown) {
    super("We couldn't check this right now. Please try again in a moment.", { cause });
  }
}

/** The user message for checking a comment: the comment plus what it is replying to, for context. */
export function buildCommentPrompt(input: { body: string; topicTitle: string; replyingTo?: string }): string {
  const parts = [`This comment was posted on the page "${input.topicTitle}".`];
  if (input.replyingTo) parts.push(`It replies to this comment:\n<replied_to>\n${input.replyingTo}\n</replied_to>`);
  parts.push(`The comment to classify:\n<comment>\n${input.body}\n</comment>`);
  return parts.join("\n\n");
}

/** Local mode: everything is fine unless the text asks for a verdict, so all three paths can be tried. */
export function stubVerdict(text: string): Verdict {
  if (text.includes("[[test:severe]]")) return { verdict: "severe", reason: "This is a test of a refused post." };
  if (text.includes("[[test:mild]]")) return { verdict: "mild", reason: "This is a test of a hidden post." };
  return { verdict: "fine", reason: "Looks fine." };
}

let client: Anthropic | undefined;

async function classify(system: string, content: Anthropic.MessageParam["content"]): Promise<Verdict> {
  client ??= new Anthropic({ maxRetries: 1, timeout: 15_000 });
  try {
    const response = await client.messages.parse({
      model: MODEL,
      max_tokens: 1024,
      output_config: { effort: "low", format: zodOutputFormat(VerdictSchema) },
      system,
      messages: [{ role: "user", content }],
    });
    // A safety refusal means the model wouldn't engage with the content at all.
    if (response.stop_reason === "refusal") return { verdict: "severe", reason: "This can't be posted here." };
    if (!response.parsed_output) throw new Error(`Unparseable moderation response (stop: ${response.stop_reason})`);
    return response.parsed_output;
  } catch (error) {
    throw new ModerationUnavailableError(error);
  }
}

export async function checkComment(input: { body: string; topicTitle: string; replyingTo?: string }): Promise<Verdict> {
  if (isLocalMode()) return stubVerdict(input.body);
  return classify(MODERATION_POLICY, buildCommentPrompt(input));
}

export async function checkName(name: string): Promise<Verdict> {
  if (isLocalMode()) return stubVerdict(name);
  return classify(`${MODERATION_POLICY}\n\n${NAME_POLICY_NOTE}`, `The display name to classify:\n<name>${name}</name>`);
}

export async function checkPhoto(bytes: Buffer, mediaType: PhotoType): Promise<Verdict> {
  if (isLocalMode()) return { verdict: "fine", reason: "Looks fine." };
  return classify(`${MODERATION_POLICY}\n\n${PHOTO_POLICY_NOTE}`, [
    { type: "image", source: { type: "base64", media_type: mediaType, data: bytes.toString("base64") } },
    { type: "text", text: "Classify this profile photo." },
  ]);
}
