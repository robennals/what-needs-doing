import { describe, expect, it, vi } from "vitest";
import { addComment, addUser } from "@/src/comments/testing";
import { createTestDb } from "@/src/db/client";
import { setFollowing } from "@/src/follows/follows";
import { addOrganization, addProblem } from "@/src/graph/testing";
import { notificationsFor } from "@/src/notifications/store";
import { gatherDigests, sendDigests } from "./gather";

const at = (h: number) => new Date(Date.UTC(2026, 0, 1, h));

async function setup() {
  const db = await createTestDb();
  const problem = await addProblem(db, "p", { title: "Problem P" });
  await addUser(db, "ann");
  await addUser(db, "bob", { name: "Bob" });
  return { db, problem, target: { kind: "problem" as const, id: problem.id } };
}

describe("gatherDigests", () => {
  it("collects other people's new comments on followed pages", async () => {
    const { db, problem, target } = await setup();
    await setFollowing(db, "ann", target, true);
    await addComment(db, "bob", { problemId: problem.id }, { body: "new one", createdAt: new Date(Date.now() + 1000) });
    await addComment(db, "ann", { problemId: problem.id }, { body: "my own", createdAt: new Date(Date.now() + 1000) });
    await addComment(db, "bob", { problemId: problem.id }, { body: "hidden", moderation: "collapsed", createdAt: new Date(Date.now() + 1000) });
    const digests = await gatherDigests(db, new Date(Date.now() + 5000));
    expect(digests).toEqual([
      {
        to: { id: "ann", email: "ann@example.com", name: "ann", digestEmails: true },
        sections: [{ kind: "comments", title: "Problem P", href: "/p/p/comments", count: 1, excerpts: [{ author: "Bob", text: "new one" }] }],
      },
    ]);
  });

  it("ignores comments from before the follow, and people with nothing new", async () => {
    const { db, problem, target } = await setup();
    await addComment(db, "bob", { problemId: problem.id }, { createdAt: at(1) });
    await setFollowing(db, "ann", target, true);
    expect(await gatherDigests(db, new Date(Date.now() + 5000))).toEqual([]);
  });

  it("covers organizations too", async () => {
    const { db, problem } = await setup();
    const org = await addOrganization(db, "acme", problem.id);
    await setFollowing(db, "ann", { kind: "organization", id: org.id }, true);
    await addComment(db, "bob", { organizationId: org.id }, { createdAt: new Date(Date.now() + 1000) });
    const [digest] = await gatherDigests(db, new Date(Date.now() + 5000));
    expect(digest.sections[0]).toMatchObject({ title: "acme", href: "/o/acme/comments" });
  });

  it("sends nothing the second time it runs for the same moment", async () => {
    const { db, problem, target } = await setup();
    await setFollowing(db, "ann", target, true);
    await addComment(db, "bob", { problemId: problem.id }, { createdAt: new Date(Date.now() + 1000) });
    const now = new Date(Date.now() + 5000);
    expect(await sendDigests(db, now, "https://site.org")).toEqual({ sent: 1, notified: 1, failed: 0 });
    expect(await sendDigests(db, now, "https://site.org")).toEqual({ sent: 0, notified: 0, failed: 0 });
  });

  it("notifies, but doesn't email, people who turned the daily email off", async () => {
    const { db, problem } = await setup();
    await addUser(db, "quiet", { digestEmails: false });
    await setFollowing(db, "quiet", { kind: "problem", id: problem.id }, true);
    await addComment(db, "bob", { problemId: problem.id }, { body: "news", createdAt: new Date(Date.now() + 1000) });
    const log = vi.spyOn(console, "info").mockImplementation(() => {});
    expect(await sendDigests(db, new Date(Date.now() + 5000), "https://site.org")).toEqual({ sent: 0, notified: 1, failed: 0 });
    expect(log).not.toHaveBeenCalled();
    log.mockRestore();
    expect((await notificationsFor(db, "quiet")).items).toMatchObject([
      { kind: "followed_page", title: "1 new comment on Problem P", body: "Bob: news", href: "/p/p/comments", read: false },
    ]);
  });

  it("emails people who want it, with a notification per page", async () => {
    const { db, problem, target } = await setup();
    const org = await addOrganization(db, "acme", problem.id);
    await setFollowing(db, "ann", target, true);
    await setFollowing(db, "ann", { kind: "organization", id: org.id }, true);
    await addComment(db, "bob", { problemId: problem.id }, { createdAt: new Date(Date.now() + 1000) });
    await addComment(db, "bob", { organizationId: org.id }, { createdAt: new Date(Date.now() + 1000) });
    const log = vi.spyOn(console, "info").mockImplementation(() => {});
    expect(await sendDigests(db, new Date(Date.now() + 5000), "https://site.org")).toEqual({ sent: 1, notified: 1, failed: 0 });
    expect(log).toHaveBeenCalledOnce();
    log.mockRestore();
    expect((await notificationsFor(db, "ann")).items.map((n) => n.href).sort()).toEqual(["/o/acme/comments", "/p/p/comments"]);
  });
});
