import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import type { CurrentUser } from "@/src/auth/session";
import { addUser } from "@/src/comments/testing";
import { createTestDb } from "@/src/db/client";
import { suggestions } from "@/src/db/schema";
import { addProblem } from "@/src/graph/testing";
import {
  getPageSuggestions,
  listForReview,
  normalizeUrl,
  reopenSuggestion,
  reviewSuggestion,
  suggestFor,
  SUGGESTION_RATE_LIMIT,
  suggestionForReview,
} from "./service";

const subProblem = { problemSlug: "p", kind: "sub_problem" as const, title: "Cheaper rent", body: "People could afford to stay." };

async function setup() {
  const db = await createTestDb();
  const problem = await addProblem(db, "p", { title: "Problem P" });
  await addUser(db, "ann", { name: "Ann" });
  const ann: CurrentUser = { id: "ann", name: "Ann", email: "ann@example.com", image: null, replyEmails: true, digestEmails: true };
  return { db, problem, ann };
}

describe("suggestFor", () => {
  it("asks a signed-out person to sign in and a nameless one to choose a name", async () => {
    const { db, ann } = await setup();
    expect(await suggestFor(db, null, subProblem)).toMatchObject({ ok: false, needs: "sign-in" });
    expect(await suggestFor(db, { ...ann, name: "" }, subProblem)).toMatchObject({ ok: false, needs: "name" });
  });

  it("saves a fine suggestion and shows it on its page", async () => {
    const { db, ann } = await setup();
    const result = await suggestFor(db, ann, { ...subProblem, title: "  Cheaper rent  " });
    expect(result).toMatchObject({ ok: true, hiddenReason: null, suggestion: { title: "Cheaper rent", author: { name: "Ann" } } });
    expect((await getPageSuggestions(db, "p")).map((s) => s.title)).toEqual(["Cheaper rent"]);
  });

  it("needs a title and an explanation", async () => {
    const { db, ann } = await setup();
    expect(await suggestFor(db, ann, { ...subProblem, title: " " })).toMatchObject({ ok: false });
    expect(await suggestFor(db, ann, { ...subProblem, body: "" })).toMatchObject({ ok: false });
    expect(await suggestFor(db, ann, { ...subProblem, body: "x".repeat(2001) })).toMatchObject({ ok: false });
  });

  it("keeps an organization's website, adding https:// if left off, and refuses one that isn't an address", async () => {
    const { db, ann } = await setup();
    const org = { problemSlug: "p", kind: "organization" as const, title: "Shelter", body: "Runs hostels." };
    expect(await suggestFor(db, ann, { ...org, url: "shelter.org.uk" })).toMatchObject({ ok: true, suggestion: { url: "https://shelter.org.uk/" } });
    expect(await suggestFor(db, ann, { ...org, url: "not a website" })).toMatchObject({ ok: false });
    expect(await suggestFor(db, ann, { ...subProblem, url: "https://ignored.org" })).toMatchObject({ ok: true, suggestion: { url: null } });
  });

  it("doesn't show a mild suggestion to others, and refuses a severe one", async () => {
    const { db, ann } = await setup();
    expect(await suggestFor(db, ann, { ...subProblem, body: "rude [[test:mild]]" })).toMatchObject({
      ok: true,
      hiddenReason: "This is a test of a hidden post.",
    });
    expect(await suggestFor(db, ann, { ...subProblem, body: "awful [[test:severe]]" })).toMatchObject({ ok: false });
    expect(await getPageSuggestions(db, "p")).toEqual([]);
    // Both are kept for the reviewer.
    expect((await db.select().from(suggestions)).map((s) => s.moderation).sort()).toEqual(["collapsed", "refused"]);
  });

  it("refuses an unknown page", async () => {
    const { db, ann } = await setup();
    expect(await suggestFor(db, ann, { ...subProblem, problemSlug: "nope" })).toMatchObject({ ok: false });
  });

  it("limits how many suggestions one person makes in an hour", async () => {
    const { db, ann } = await setup();
    for (let i = 0; i < SUGGESTION_RATE_LIMIT.count; i++) expect(await suggestFor(db, ann, subProblem)).toMatchObject({ ok: true });
    expect(await suggestFor(db, ann, subProblem)).toMatchObject({ ok: false, error: expect.stringMatching(/wait/) });
  });
});

describe("reviewing", () => {
  it("lists pending suggestions with their page and author, and hides reviewed ones from the page", async () => {
    const { db, ann } = await setup();
    const first = await suggestFor(db, ann, subProblem);
    const second = await suggestFor(db, ann, { ...subProblem, title: "Second" });
    if (!first.ok || !second.ok) throw new Error("expected ok");
    // Both can land in the same millisecond, which would leave their order to chance.
    await db.update(suggestions).set({ createdAt: new Date(Date.now() + 1000) }).where(eq(suggestions.id, second.suggestion.id));

    const queue = await listForReview(db);
    expect(queue.map((s) => s.title)).toEqual(["Second", "Cheaper rent"]);
    expect(queue[0]).toMatchObject({ problem: { slug: "p", title: "Problem P" }, author: { id: "ann", email: "ann@example.com" }, status: "pending" });

    expect(await reviewSuggestion(db, first.suggestion.id, "approved", "Added as cheaper-rent")).toBe(true);
    expect((await getPageSuggestions(db, "p")).map((s) => s.title)).toEqual(["Second"]);
    expect((await listForReview(db)).map((s) => s.title)).toEqual(["Second"]);
    expect(await listForReview(db, ["approved"])).toMatchObject([{ title: "Cheaper rent", reviewNote: "Added as cheaper-rent" }]);

    expect(await reopenSuggestion(db, first.suggestion.id)).toBe(true);
    expect((await getPageSuggestions(db, "p")).map((s) => s.title)).toEqual(["Cheaper rent", "Second"]);
  });

  it("reports an unknown id", async () => {
    const { db } = await setup();
    expect(await reviewSuggestion(db, "00000000-0000-0000-0000-000000000000", "rejected", "dup")).toBe(false);
  });
});

describe("normalizeUrl", () => {
  it("accepts web addresses with or without a scheme", () => {
    expect(normalizeUrl("https://a.org/x")).toBe("https://a.org/x");
    expect(normalizeUrl("a.org")).toBe("https://a.org/");
    expect(normalizeUrl("javascript:alert(1)")).toBeNull();
    expect(normalizeUrl("ftp://a.org")).toBeNull();
    expect(normalizeUrl("localhost")).toBeNull();
  });
});

describe("suggestionForReview", () => {
  it("finds one suggestion with its author's email and problem, but not a refused one", async () => {
    const { db, ann } = await setup();
    const made = await suggestFor(db, ann, subProblem);
    if (!made.ok) throw new Error(made.error);
    expect(await suggestionForReview(db, made.suggestion.id)).toMatchObject({
      title: "Cheaper rent",
      author: { name: "Ann", email: "ann@example.com" },
      problem: { slug: "p", title: "Problem P" },
    });
    await suggestFor(db, ann, { ...subProblem, body: "awful [[test:severe]]" });
    const [refused] = await db.select().from(suggestions).where(eq(suggestions.moderation, "refused"));
    expect(await suggestionForReview(db, refused.id)).toBeNull();
  });
});
