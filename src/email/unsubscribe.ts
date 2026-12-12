import { createHmac, timingSafeEqual } from "node:crypto";
import { isLocalMode, requireEnv } from "@/src/env";

export type EmailKind = "reply" | "digest";

function key(): string {
  // Same secret as sessions; local mode falls back like the auth setup does.
  return isLocalMode() ? (process.env.BETTER_AUTH_SECRET ?? "local-mode-secret-not-for-real-data") : requireEnv("BETTER_AUTH_SECRET");
}

function sign(payload: string): string {
  return createHmac("sha256", key()).update(payload).digest("base64url");
}

/** A token that turns off one kind of email for one person, without signing in. */
export function unsubscribeToken(userId: string, kind: EmailKind): string {
  const payload = Buffer.from(`${userId}:${kind}`).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function readUnsubscribeToken(token: string): { userId: string; kind: EmailKind } | null {
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  const decoded = Buffer.from(payload, "base64url").toString();
  const split = decoded.lastIndexOf(":");
  const userId = decoded.slice(0, split);
  const kind = decoded.slice(split + 1);
  return userId && (kind === "reply" || kind === "digest") ? { userId, kind } : null;
}
