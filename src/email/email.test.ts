import { afterEach, describe, expect, it, vi } from "vitest";
import type { CurrentUser } from "@/src/auth/session";
import { addComment, addUser } from "@/src/comments/testing";
import { createTestDb } from "@/src/db/client";
import { addProblem } from "@/src/graph/testing";
import { notificationsFor } from "@/src/notifications/store";
import { suggestFor } from "@/src/suggestions/service";
import { tellAdminAboutComment, tellAdminAboutSuggestion } from "./admin";
import { digestEmail, excerpt, newCommentEmail, newSuggestionEmail, replyEmail, resolutionEmail } from "./templates";
import { readUnsubscribeToken, unsubscribeToken } from "./unsubscribe";

describe("unsubscribe tokens", () => {
  it("round-trip a person and kind", () => {
    expect(readUnsubscribeToken(unsubscribeToken("user:with:colons", "digest"))).toEqual({ userId: "user:with:colons", kind: "digest" });
  });

  it("reject a tampered token", () => {
    const token = unsubscribeToken("ann", "reply");
    const [payload, sig] = token.split(".");
    const otherPayload = Buffer.from("bob:reply").toString("base64url");
    expect(readUnsubscribeToken(`${otherPayload}.${sig}`)).toBeNull();
    expect(readUnsubscribeToken(`${payload}.${sig.slice(0, -2)}xx`)).toBeNull();
    expect(readUnsubscribeToken("garbage")).toBeNull();
  });
});

describe("emails", () => {
  const notice = {
    to: { id: "ann", email: "ann@example.com", name: "Ann", replyEmails: true },
    replierName: "Bob <script>",
    pageTitle: "Homelessness",
    parentBody: "Permits matter.",
    replyBody: "Agreed.",
    href: "/p/homelessness/comments#c-1",
  };

  it("links a reply email to the reply and offers one-click unsubscribe", () => {
    const email = replyEmail(notice, "https://site.org");
    expect(email.subject).toBe("Bob <script> replied to you on Homelessness");
    expect(email.text).toContain("https://site.org/p/homelessness/comments#c-1");
    expect(email.html).toContain("Bob &lt;script&gt;");
    expect(email.headers?.["List-Unsubscribe"]).toMatch(/^<https:\/\/site\.org\/unsubscribe\?token=/);
  });

  it("summarises a digest across pages", () => {
    const email = digestEmail(
      {
        to: { ...notice.to, digestEmails: true },
        sections: [
          { kind: "comments", title: "A", href: "/p/a/comments", count: 2, excerpts: [{ author: "Bob", text: "hi" }] },
          { kind: "comments", title: "B", href: "/o/b/comments", count: 1, excerpts: [] },
        ],
      },
      "https://site.org",
    );
    expect(email.subject).toBe("3 new comments on 2 pages you follow");
    expect(email.text).toContain("https://site.org/o/b/comments");
  });

  it("cuts excerpts at a word", () => {
    expect(excerpt("one two three four", 9)).toBe("one two…");
  });
});

describe("emails to the editor", () => {
  const comment = {
    authorName: "Bob <b>",
    authorEmail: "bob@example.com",
    pageTitle: "Homelessness",
    body: "Agreed.",
    parentBody: "Permits matter.",
    hiddenReason: "Rude.",
    href: "/p/homelessness/comments#c-1",
  };

  it("show a new comment with what it replies to and why it was hidden", () => {
    const email = newCommentEmail(comment, "editor@example.com", "https://site.org");
    expect(email.to).toBe("editor@example.com");
    expect(email.subject).toBe("Bob <b> replied to a comment on Homelessness");
    expect(email.text).toContain("> Permits matter.");
    expect(email.text).toContain("The abuse check hid this from others: Rude.");
    expect(email.text).toContain("https://site.org/p/homelessness/comments#c-1");
    expect(email.html).toContain("Bob &lt;b&gt;");
    expect(newCommentEmail({ ...comment, parentBody: null }, "e", "s").subject).toBe("Bob <b> commented on Homelessness");
  });

  it("show a new suggestion with its website and how to review it", () => {
    const email = newSuggestionEmail(
      {
        id: "s1",
        kind: "organization",
        title: "Shelter",
        url: "https://shelter.org.uk/",
        body: "Runs hostels.",
        author: { id: "bob", name: "Bob", email: "bob@example.com", image: null },
        createdAt: "",
        moderation: "visible",
        moderationReason: null,
        resolution: null,
        problem: { slug: "homelessness", title: "Homelessness" },
      },
      "editor@example.com",
      "https://site.org",
    );
    expect(email.subject).toBe("Bob suggested an organization for Homelessness: Shelter");
    expect(email.text).toContain("https://shelter.org.uk/");
    expect(email.text).toContain("https://site.org/p/homelessness");
    expect(email.text).toContain("pnpm suggestions");
    expect(email.text).not.toContain("abuse check");
  });
});

// In local mode sendEmail prints the email instead of sending it, so these read the log.
async function setup() {
  const db = await createTestDb();
  const problem = await addProblem(db, "p", { title: "Problem P" });
  await addUser(db, "ann", { name: "Ann" });
  const log = vi.spyOn(console, "info").mockImplementation(() => {});
  return { db, problem, log };
}

afterEach(() => {
  delete process.env.ADMIN_EMAIL;
  vi.restoreAllMocks();
});

describe("sending emails to the editor", () => {
  it("tell ADMIN_EMAIL about a new comment", async () => {
    const { db, problem, log } = await setup();
    process.env.ADMIN_EMAIL = "editor@example.com";
    const comment = await addComment(db, "ann", { problemId: problem.id }, { body: "Permits matter." });
    await tellAdminAboutComment(db, comment.id);
    expect(log).toHaveBeenCalledOnce();
    expect(log.mock.calls[0][0]).toContain("to editor@example.com: Ann commented on Problem P");
  });

  it("tell ADMIN_EMAIL about a new suggestion", async () => {
    const { db, log } = await setup();
    process.env.ADMIN_EMAIL = "editor@example.com";
    const ann: CurrentUser = { id: "ann", name: "Ann", email: "ann@example.com", image: null, replyEmails: true, digestEmails: true };
    const made = await suggestFor(db, ann, { problemSlug: "p", kind: "organization", title: "Shelter", body: "Runs hostels." });
    if (!made.ok) throw new Error(made.error);
    await tellAdminAboutSuggestion(db, made.suggestion.id);
    expect(log.mock.calls[0][0]).toContain("to editor@example.com: Ann suggested an organization for Problem P: Shelter");
  });

  it("also notify the editor on the site, if they have an account with that address", async () => {
    const { db, problem } = await setup();
    await addUser(db, "editor");
    process.env.ADMIN_EMAIL = "Editor@Example.com";
    const parent = await addComment(db, "ann", { problemId: problem.id });
    const comment = await addComment(db, "ann", { problemId: problem.id }, { parentId: parent.id, body: "Me again." });
    await tellAdminAboutComment(db, comment.id);
    expect((await notificationsFor(db, "editor")).items).toMatchObject([
      { kind: "new_comment", title: "Ann replied to a comment on Problem P", body: "Me again.", href: `/p/p/comments#c-${comment.id}` },
    ]);
    expect((await notificationsFor(db, "ann")).items).toEqual([]);
  });

  it("notify the editor about a new suggestion", async () => {
    const { db } = await setup();
    await addUser(db, "editor");
    process.env.ADMIN_EMAIL = "editor@example.com";
    const ann: CurrentUser = { id: "ann", name: "Ann", email: "ann@example.com", image: null, replyEmails: true, digestEmails: true };
    const made = await suggestFor(db, ann, { problemSlug: "p", kind: "sub_problem", title: "Cheap halls", body: "Somewhere to meet." });
    if (!made.ok) throw new Error(made.error);
    await tellAdminAboutSuggestion(db, made.suggestion.id);
    expect((await notificationsFor(db, "editor")).items).toMatchObject([
      { kind: "new_suggestion", title: "Ann suggested something that would help for Problem P", body: "Cheap halls: Somewhere to meet.", href: "/p/p" },
    ]);
  });

  it("send nothing without ADMIN_EMAIL, or for the editor's own comments", async () => {
    const { db, problem, log } = await setup();
    const comment = await addComment(db, "ann", { problemId: problem.id });
    await tellAdminAboutComment(db, comment.id);
    process.env.ADMIN_EMAIL = " ANN@example.com ";
    await tellAdminAboutComment(db, comment.id);
    expect(log).not.toHaveBeenCalled();
  });
});

describe("resolutionEmail", () => {
  const notice = {
    resolutionId: "r1",
    to: { id: "ilse", email: "ilse@example.com", name: "ilse", replyEmails: true },
    about: { kind: "suggestion" as const, title: "Enforce the law <evenly>" },
    page: { title: "Reduce war", href: "/p/war" },
    resolution: {
      outcome: "not_added" as const,
      reply: "We keep the map neutral.",
      resolvedAt: "2026-12-20T00:00:00.000Z",
      links: [{ href: "/p/cut-the-flow-of-weapons-to-wars", title: "Cut the flow of weapons to wars" }],
    },
  };

  it("tells the member what we did, why, and where to look, with a replies unsubscribe link", () => {
    const email = resolutionEmail([notice], "https://site.org");
    expect(email.to).toBe("ilse@example.com");
    expect(email.subject).toBe("Your suggestion on Reduce war");
    expect(email.text).toContain("Enforce the law <evenly>");
    expect(email.text).toContain("Not added");
    expect(email.text).toContain("We keep the map neutral.");
    expect(email.text).toContain("https://site.org/p/cut-the-flow-of-weapons-to-wars");
    expect(email.text).toContain("https://site.org/p/war");
    expect(email.html).toContain("Enforce the law &lt;evenly&gt;");
    expect(email.headers?.["List-Unsubscribe"]).toContain("https://site.org/unsubscribe?token=");
    expect(readUnsubscribeToken(email.headers!["List-Unsubscribe"].slice(1, -1).split("token=")[1])).toEqual({ userId: "ilse", kind: "reply" });
  });

  it("covers several replies in one email, naming each page when they differ", () => {
    const comment = {
      ...notice,
      resolutionId: "r2",
      about: { kind: "comment" as const, excerpt: "Where does access fit?" },
      page: { title: "Expand opportunity", href: "/p/opportunity/comments/c1" },
      resolution: { ...notice.resolution, outcome: "added" as const, reply: "Added a page.", links: [] },
    };
    const email = resolutionEmail([notice, comment], "https://site.org");
    expect(email.subject).toBe("Replies to 2 things you wrote");
    expect(email.text).toContain("Your suggestion on Reduce war");
    expect(email.text).toContain("Your comment on Expand opportunity");
    expect(email.text).toContain("We keep the map neutral.");
    expect(email.text).toContain("Added a page.");
    expect(email.text).toContain("https://site.org/p/opportunity/comments/c1");
  });
});
