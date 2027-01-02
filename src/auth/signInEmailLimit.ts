import { lte, sql } from "drizzle-orm";
import type { Db } from "@/src/db/client";
import { verification } from "@/src/db/schema";

export const SIGN_IN_EMAILS_PER_INBOX_PER_DAY = 10;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

/** The inbox an address delivers to, so that rob+1@ and rob+2@ share one limit. Only for counting, not for sign-in. */
export function inboxFor(email: string): string {
  const [, name, domain] = email.trim().toLowerCase().match(/^([^+]*).*@(.*)$/) ?? [];
  if (domain === undefined) return email.trim().toLowerCase();
  return `${domain === "gmail.com" ? name.replaceAll(".", "") : name}@${domain}`;
}

/**
 * Counts a sign-in email to this address, and says whether it's within the
 * day's limit. Better Auth limits how fast one IP address can ask; this stops
 * someone who keeps changing IP from flooding one person's inbox.
 *
 * The counts live in Better Auth's `verification` table, which holds
 * short-lived values by name, and which Better Auth clears of expired rows.
 */
export async function countSignInEmail(db: Db, email: string, now = new Date()): Promise<boolean> {
  const key = `sign-in-emails:${inboxFor(email)}`;
  const dayOver = lte(verification.expiresAt, now);
  const expiresAt = new Date(now.getTime() + ONE_DAY_MS);
  // One statement, so requests made at the same moment are each counted.
  const [row] = await db
    .insert(verification)
    .values({ id: key, identifier: key, value: "1", expiresAt, createdAt: now, updatedAt: now })
    .onConflictDoUpdate({
      target: verification.id,
      set: {
        value: sql`case when ${dayOver} then '1' else (${verification.value}::int + 1)::text end`,
        expiresAt: sql`case when ${dayOver} then ${sql.param(expiresAt, verification.expiresAt)} else ${verification.expiresAt} end`,
        updatedAt: now,
      },
    })
    .returning({ count: verification.value });
  return Number(row.count) <= SIGN_IN_EMAILS_PER_INBOX_PER_DAY;
}
