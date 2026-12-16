import { describe, expect, it } from "vitest";
import { digestEmail, excerpt, replyEmail } from "./templates";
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
    to: { id: "ann", email: "ann@example.com", name: "Ann" },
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
        to: notice.to,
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
