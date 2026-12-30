import { describe, expect, it } from "vitest";
import { addComment, addUser } from "@/src/comments/testing";
import { createTestDb } from "@/src/db/client";
import type { EmailMessage } from "@/src/email/send";
import { tellAboutReply } from "@/src/email/replies";
import { addProblem } from "@/src/graph/testing";
import { addNotifications, markAllRead, notificationsFor, PANEL_SIZE, userIdByEmail, type NewNotification } from "./store";

const at = (minute: number) => new Date(Date.UTC(2026, 11, 21, 9, minute));
const note = (userId: string, title: string): NewNotification => ({ userId, kind: "reply", title, body: "", href: "/" });

async function setup() {
  const db = await createTestDb();
  const problem = await addProblem(db, "p", { title: "Problem P" });
  await addUser(db, "ann", { name: "Ann" });
  await addUser(db, "bob", { name: "Bob" });
  return { db, problem };
}

describe("notifications", () => {
  it("lists a member's own, newest first, with how many are new", async () => {
    const { db } = await setup();
    await addNotifications(db, [note("ann", "first")], at(1));
    await addNotifications(db, [note("ann", "second"), note("bob", "bob's")], at(2));
    const { unread, items } = await notificationsFor(db, "ann");
    expect(unread).toBe(2);
    expect(items.map((n) => [n.title, n.read, n.createdAt])).toEqual([
      ["second", false, at(2).toISOString()],
      ["first", false, at(1).toISOString()],
    ]);
  });

  it("marks only that member's as read, and counts what's new since", async () => {
    const { db } = await setup();
    await addNotifications(db, [note("ann", "old"), note("bob", "bob's")], at(1));
    await markAllRead(db, "ann", at(2));
    await addNotifications(db, [note("ann", "new")], at(3));
    const ann = await notificationsFor(db, "ann");
    expect(ann.unread).toBe(1);
    expect(ann.items.map((n) => [n.title, n.read])).toEqual([
      ["new", false],
      ["old", true],
    ]);
    expect((await notificationsFor(db, "bob")).unread).toBe(1);
  });

  it(`shows the newest ${PANEL_SIZE}, but counts every new one`, async () => {
    const { db } = await setup();
    for (let i = 0; i <= PANEL_SIZE; i++) await addNotifications(db, [note("ann", `n${i}`)], at(i));
    const { unread, items } = await notificationsFor(db, "ann");
    expect(unread).toBe(PANEL_SIZE + 1);
    expect(items).toHaveLength(PANEL_SIZE);
    expect(items.at(-1)?.title).toBe("n1");
  });

  it("finds an account by email, ignoring case and spaces", async () => {
    const { db } = await setup();
    expect(await userIdByEmail(db, " ANN@example.com ")).toBe("ann");
    expect(await userIdByEmail(db, "nobody@example.com")).toBeNull();
  });
});

describe("tellAboutReply", () => {
  const capture = () => {
    const sent: EmailMessage[] = [];
    return { sent, send: async (m: EmailMessage) => void sent.push(m) };
  };

  it("notifies and emails the parent's author", async () => {
    const { db, problem } = await setup();
    const parent = await addComment(db, "ann", { problemId: problem.id });
    const reply = await addComment(db, "bob", { problemId: problem.id }, { parentId: parent.id, body: "Agreed, and here's why." });
    const { sent, send } = capture();
    await tellAboutReply(db, reply.id, send);
    expect(sent.map((m) => m.subject)).toEqual(["Bob replied to you on Problem P"]);
    expect((await notificationsFor(db, "ann")).items).toMatchObject([
      { kind: "reply", title: "Bob replied to you on Problem P", body: "Agreed, and here's why.", href: `/p/p/comments#c-${reply.id}`, read: false },
    ]);
  });

  it("only notifies someone who turned reply emails off", async () => {
    const { db, problem } = await setup();
    await addUser(db, "quiet", { replyEmails: false });
    const parent = await addComment(db, "quiet", { problemId: problem.id });
    const reply = await addComment(db, "bob", { problemId: problem.id }, { parentId: parent.id });
    const { sent, send } = capture();
    await tellAboutReply(db, reply.id, send);
    expect(sent).toEqual([]);
    expect((await notificationsFor(db, "quiet")).unread).toBe(1);
  });

  it("tells nobody about a reply to yourself", async () => {
    const { db, problem } = await setup();
    const parent = await addComment(db, "ann", { problemId: problem.id });
    const reply = await addComment(db, "ann", { problemId: problem.id }, { parentId: parent.id });
    const { sent, send } = capture();
    await tellAboutReply(db, reply.id, send);
    expect(sent).toEqual([]);
    expect((await notificationsFor(db, "ann")).items).toEqual([]);
  });
});
