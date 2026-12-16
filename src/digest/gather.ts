import { and, eq, gt, isNull, lte, ne, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Db } from "@/src/db/client";
import { comments, follows, organizations, problems, user } from "@/src/db/schema";
import { sendEmail } from "@/src/email/send";
import { digestEmail, type Digest, type DigestSection } from "@/src/email/templates";

const EXCERPTS_PER_PAGE = 3;

/**
 * Everyone's daily email as of `now`: for each page they follow, the comments
 * other people posted since their last daily email (or since they followed,
 * if later). People with nothing new are left out.
 */
export async function gatherDigests(db: Db, now: Date): Promise<Digest[]> {
  const reader = alias(user, "reader");
  const author = alias(user, "author");
  const rows = await db
    .select({
      reader: { id: reader.id, email: reader.email, name: reader.name },
      problemSlug: problems.slug,
      problemTitle: problems.title,
      orgSlug: organizations.slug,
      orgName: organizations.name,
      author: author.name,
      body: comments.body,
      createdAt: comments.createdAt,
    })
    .from(follows)
    .innerJoin(reader, eq(reader.id, follows.userId))
    .innerJoin(comments, or(eq(comments.problemId, follows.problemId), eq(comments.organizationId, follows.organizationId)))
    .innerJoin(author, eq(author.id, comments.authorId))
    .leftJoin(problems, eq(problems.id, follows.problemId))
    .leftJoin(organizations, eq(organizations.id, follows.organizationId))
    .where(
      and(
        eq(reader.digestEmails, true),
        eq(comments.moderation, "visible"),
        isNull(comments.deletedAt),
        ne(comments.authorId, reader.id),
        gt(comments.createdAt, sql`greatest(${follows.createdAt}, coalesce(${reader.digestSentAt}, ${follows.createdAt}))`),
        lte(comments.createdAt, now),
      ),
    );

  const byReader = new Map<string, { to: Digest["to"]; pages: Map<string, DigestSection> }>();
  for (const row of rows.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())) {
    const entry = byReader.get(row.reader.id) ?? { to: row.reader, pages: new Map() };
    byReader.set(row.reader.id, entry);
    const href = row.problemSlug ? `/p/${row.problemSlug}/comments` : `/o/${row.orgSlug}/comments`;
    const section = entry.pages.get(href) ?? { kind: "comments", title: row.problemTitle ?? row.orgName ?? "", href, count: 0, excerpts: [] };
    entry.pages.set(href, section);
    section.count += 1;
    if (section.excerpts.length < EXCERPTS_PER_PAGE) section.excerpts.push({ author: row.author, text: row.body });
  }
  return [...byReader.values()].map(({ to, pages }) => ({
    to,
    sections: [...pages.values()].sort((a, b) => b.count - a.count || a.title.localeCompare(b.title)),
  }));
}

/** Send everyone's daily email and remember when, so the next one starts from here. */
export async function sendDigests(db: Db, now: Date, baseUrl: string): Promise<{ sent: number; failed: number }> {
  let sent = 0;
  let failed = 0;
  for (const digest of await gatherDigests(db, now)) {
    try {
      await sendEmail(digestEmail(digest, baseUrl));
      await db.update(user).set({ digestSentAt: now }).where(eq(user.id, digest.to.id));
      sent += 1;
    } catch (error) {
      console.error(`Daily email to ${digest.to.id} failed`, error);
      failed += 1;
    }
  }
  return { sent, failed };
}
