import { and, count, desc, eq, isNull, sql } from "drizzle-orm";
import type { Db } from "@/src/db/client";
import { notifications, user, type NotificationKind } from "@/src/db/schema";

/** What to tell a member: written the same moment as the email it goes with. */
export type NewNotification = { userId: string; kind: NotificationKind; title: string; body: string; href: string };

/** A notification as the panel shows it. */
export type NotificationView = { id: string; kind: NotificationKind; title: string; body: string; href: string; createdAt: string; read: boolean };

/** How many the panel shows, newest first. */
export const PANEL_SIZE = 30;

export async function addNotifications(db: Db, items: NewNotification[], now = new Date()): Promise<void> {
  if (items.length) await db.insert(notifications).values(items.map((n) => ({ ...n, createdAt: now })));
}

/** The member's newest notifications, and how many they haven't seen. */
export async function notificationsFor(db: Db, userId: string): Promise<{ unread: number; items: NotificationView[] }> {
  const [rows, [{ unread }]] = await Promise.all([
    db.select().from(notifications).where(eq(notifications.userId, userId)).orderBy(desc(notifications.createdAt)).limit(PANEL_SIZE),
    db
      .select({ unread: count() })
      .from(notifications)
      .where(and(eq(notifications.userId, userId), isNull(notifications.readAt))),
  ]);
  return {
    unread,
    items: rows.map((r) => ({ id: r.id, kind: r.kind, title: r.title, body: r.body, href: r.href, createdAt: r.createdAt.toISOString(), read: r.readAt !== null })),
  };
}

/** Called when the member opens the panel: everything in it has now been seen. */
export async function markAllRead(db: Db, userId: string, now = new Date()): Promise<void> {
  await db
    .update(notifications)
    .set({ readAt: now })
    .where(and(eq(notifications.userId, userId), isNull(notifications.readAt)));
}

/** The account whose address is `email`, ignoring case and spaces, if there is one. */
export async function userIdByEmail(db: Db, email: string): Promise<string | null> {
  const [row] = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(sql`lower(${user.email})`, email.trim().toLowerCase()));
  return row?.id ?? null;
}
