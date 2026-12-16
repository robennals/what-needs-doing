import { eq } from "drizzle-orm";
import { getDb } from "@/src/db/client";
import { user } from "@/src/db/schema";
import { readUnsubscribeToken } from "@/src/email/unsubscribe";

async function unsubscribe(request: Request): Promise<{ ok: boolean; kind?: string }> {
  const token = new URL(request.url).searchParams.get("token") ?? "";
  const found = readUnsubscribeToken(token);
  if (!found) return { ok: false };
  const db = await getDb();
  await db
    .update(user)
    .set(found.kind === "reply" ? { replyEmails: false } : { digestEmails: false })
    .where(eq(user.id, found.userId));
  return { ok: true, kind: found.kind };
}

/** Mail apps' one-click unsubscribe (RFC 8058). */
export async function POST(request: Request) {
  const { ok } = await unsubscribe(request);
  return new Response(null, { status: ok ? 200 : 400 });
}

/** A person clicking the link in the email. */
export async function GET(request: Request) {
  const { ok, kind } = await unsubscribe(request);
  const url = new URL(ok ? `/account?unsubscribed=${kind}` : "/account?unsubscribed=invalid", request.url);
  return Response.redirect(url, 303);
}
