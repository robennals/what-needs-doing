import { and, asc, count, desc, eq, gt, inArray, type SQL } from "drizzle-orm";
import type { CurrentUser } from "@/src/auth/session";
import { check, MODERATION, type Failure } from "@/src/comments/service";
import type { Db } from "@/src/db/client";
import {
  problems,
  suggestions,
  user,
  type CommentModeration,
  type SuggestionKind,
  type SuggestionStatus,
} from "@/src/db/schema";
import { getProblemHeader } from "@/src/graph/queries";
import { MAX_SUGGESTION_BODY, MAX_SUGGESTION_TITLE, MAX_SUGGESTION_URL } from "./limits";

export const SUGGESTION_RATE_LIMIT = { count: 10, minutes: 60 };

/** A suggestion as a problem page shows it. */
export type SuggestionView = {
  id: string;
  kind: SuggestionKind;
  title: string;
  url: string | null;
  body: string;
  author: { name: string; image: string | null };
  createdAt: string;
};

export type SuggestionInput = { problemSlug: string; kind: SuggestionKind; title: string; url?: string; body: string };

export type SuggestResult = { ok: true; suggestion: SuggestionView; hiddenReason: string | null } | Failure;

const KIND_LABEL: Record<SuggestionKind, string> = { sub_problem: "something that would help solve it", organization: "an organization working on it" };

/** "https://example.org" as typed, or with https:// added when it's left off; null if it isn't a web address. */
export function normalizeUrl(raw: string): string | null {
  const text = raw.trim();
  if (!text || /\s/.test(text)) return null;
  try {
    const url = new URL(/^[a-z]+:\/\//i.test(text) ? text : `https://${text}`);
    return (url.protocol === "https:" || url.protocol === "http:") && url.hostname.includes(".") ? url.toString() : null;
  } catch {
    return null;
  }
}

type Cleaned = { title: string; url: string | null; body: string };

function clean(input: SuggestionInput): Cleaned | Failure {
  const title = input.title.trim();
  const body = input.body.trim();
  const isOrg = input.kind === "organization";
  if (!title) return { ok: false, error: isOrg ? "Give the organization's name." : "Say what would help." };
  if (title.length > MAX_SUGGESTION_TITLE) return { ok: false, error: `Keep the ${isOrg ? "name" : "title"} under ${MAX_SUGGESTION_TITLE} characters.` };
  if (!body) return { ok: false, error: isOrg ? "Say what they do on this problem." : "Say how it would help." };
  if (body.length > MAX_SUGGESTION_BODY) return { ok: false, error: `Keep the explanation under ${MAX_SUGGESTION_BODY.toLocaleString()} characters.` };
  if (!isOrg) return { title, url: null, body };
  const rawUrl = input.url?.trim() ?? "";
  if (!rawUrl) return { title, url: null, body };
  const url = rawUrl.length <= MAX_SUGGESTION_URL ? normalizeUrl(rawUrl) : null;
  if (!url) return { ok: false, error: "That website address doesn't look right." };
  return { title, url, body };
}

/** The text the abuse check sees: everything the suggestion would show. */
function moderationText(kind: SuggestionKind, s: Cleaned): string {
  return [`Suggested ${KIND_LABEL[kind]}: ${s.title}`, s.url, s.body].filter(Boolean).join("\n\n");
}

/** Record a member's suggestion for a problem page, after the same sign-in, rate and abuse checks as comments. */
export async function suggestFor(db: Db, person: CurrentUser | null, input: SuggestionInput): Promise<SuggestResult> {
  if (!person) return { ok: false, error: "Sign in to make a suggestion.", needs: "sign-in" };
  if (!person.name.trim()) return { ok: false, error: "Choose a name before making a suggestion.", needs: "name" };
  const cleaned = clean(input);
  if ("ok" in cleaned) return cleaned;
  const problem = await getProblemHeader(db, input.problemSlug);
  if (!problem) return { ok: false, error: "That page no longer exists." };

  const since = new Date(Date.now() - SUGGESTION_RATE_LIMIT.minutes * 60_000);
  const [{ recent }] = await db
    .select({ recent: count() })
    .from(suggestions)
    .where(and(eq(suggestions.authorId, person.id), gt(suggestions.createdAt, since)));
  if (recent >= SUGGESTION_RATE_LIMIT.count) return { ok: false, error: "You've made a lot of suggestions recently. Please wait a while." };

  const verdict = await check({ body: moderationText(input.kind, cleaned), topicTitle: problem.title });
  if ("ok" in verdict) return verdict;
  const moderation = MODERATION[verdict.verdict];
  const [row] = await db
    .insert(suggestions)
    .values({
      problemId: problem.id,
      kind: input.kind,
      authorId: person.id,
      ...cleaned,
      moderation,
      moderationReason: moderation === "visible" ? null : verdict.reason,
    })
    .returning();
  if (moderation === "refused") return { ok: false, error: `This suggestion wasn't posted: ${verdict.reason}` };
  return {
    ok: true,
    suggestion: viewOf({ ...row, authorName: person.name, authorImage: person.image }),
    hiddenReason: moderation === "collapsed" ? verdict.reason : null,
  };
}

type RowWithAuthor = typeof suggestions.$inferSelect & { authorName: string; authorImage: string | null };

function viewOf(row: RowWithAuthor): SuggestionView {
  return {
    id: row.id,
    kind: row.kind,
    title: row.title,
    url: row.url,
    body: row.body,
    author: { name: row.authorName, image: row.authorImage },
    createdAt: row.createdAt.toISOString(),
  };
}

const withAuthor = { authorName: user.name, authorImage: user.image } as const;

/** A problem page's suggestions waiting for review that passed the abuse check, oldest first. */
export async function getPageSuggestions(db: Db, problemSlug: string): Promise<SuggestionView[]> {
  const rows = await db
    .select({ suggestion: suggestions, ...withAuthor })
    .from(suggestions)
    .innerJoin(problems, eq(problems.id, suggestions.problemId))
    .innerJoin(user, eq(user.id, suggestions.authorId))
    .where(and(eq(problems.slug, problemSlug), eq(suggestions.status, "pending"), eq(suggestions.moderation, "visible")))
    .orderBy(asc(suggestions.createdAt));
  return rows.map(({ suggestion, authorName, authorImage }) => viewOf({ ...suggestion, authorName, authorImage }));
}

// ---- Review (used by the `pnpm suggestions` command, not the website) ----

/** Everything a reviewer needs to judge a suggestion without looking anything else up. */
export type SuggestionForReview = SuggestionView & {
  status: SuggestionStatus;
  moderation: CommentModeration;
  moderationReason: string | null;
  reviewNote: string | null;
  reviewedAt: string | null;
  author: SuggestionView["author"] & { id: string; email: string };
  problem: { slug: string; title: string };
};

async function reviewRows(db: Db, where: SQL | undefined): Promise<SuggestionForReview[]> {
  const rows = await db
    .select({ suggestion: suggestions, ...withAuthor, authorEmail: user.email, problemSlug: problems.slug, problemTitle: problems.title })
    .from(suggestions)
    .innerJoin(problems, eq(problems.id, suggestions.problemId))
    .innerJoin(user, eq(user.id, suggestions.authorId))
    .where(where)
    .orderBy(desc(suggestions.createdAt));
  return rows.map(({ suggestion, authorName, authorImage, authorEmail, problemSlug, problemTitle }) => {
    const view = viewOf({ ...suggestion, authorName, authorImage });
    return {
      ...view,
      status: suggestion.status,
      moderation: suggestion.moderation,
      moderationReason: suggestion.moderationReason,
      reviewNote: suggestion.reviewNote,
      reviewedAt: suggestion.reviewedAt?.toISOString() ?? null,
      author: { ...view.author, id: suggestion.authorId, email: authorEmail },
      problem: { slug: problemSlug, title: problemTitle },
    };
  });
}

export function listForReview(db: Db, statuses: SuggestionStatus[] = ["pending"]): Promise<SuggestionForReview[]> {
  return reviewRows(db, inArray(suggestions.status, statuses));
}

/** One suggestion, for the editor's email about it; null if it was refused or doesn't exist. */
export async function suggestionForReview(db: Db, id: string): Promise<SuggestionForReview | null> {
  const [found] = await reviewRows(db, eq(suggestions.id, id));
  return found && found.moderation !== "refused" ? found : null;
}

/**
 * Approve (it has been added to the map) or reject (with why) a suggestion.
 * Either way it stops showing on its page. Returns false if there's no such suggestion.
 */
export async function reviewSuggestion(db: Db, id: string, status: Exclude<SuggestionStatus, "pending">, note: string | null): Promise<boolean> {
  const updated = await db
    .update(suggestions)
    .set({ status, reviewNote: note?.trim() || null, reviewedAt: new Date() })
    .where(eq(suggestions.id, id))
    .returning({ id: suggestions.id });
  return updated.length > 0;
}

/** Put a reviewed suggestion back in the queue, in case it was approved or rejected by mistake. */
export async function reopenSuggestion(db: Db, id: string): Promise<boolean> {
  const updated = await db
    .update(suggestions)
    .set({ status: "pending", reviewNote: null, reviewedAt: null })
    .where(eq(suggestions.id, id))
    .returning({ id: suggestions.id });
  return updated.length > 0;
}
