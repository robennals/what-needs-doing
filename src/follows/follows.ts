import { and, eq } from "drizzle-orm";
import type { Db } from "@/src/db/client";
import { follows } from "@/src/db/schema";
import type { Target } from "@/src/comments/target";

function matches(userId: string, target: Pick<Target, "kind" | "id">) {
  return and(eq(follows.userId, userId), eq(target.kind === "problem" ? follows.problemId : follows.organizationId, target.id));
}

export async function isFollowing(db: Db, userId: string, target: Pick<Target, "kind" | "id">): Promise<boolean> {
  return (await db.select({ id: follows.id }).from(follows).where(matches(userId, target))).length > 0;
}

/** Follow or stop following; returns whether the person now follows the page. */
export async function setFollowing(db: Db, userId: string, target: Pick<Target, "kind" | "id">, follow: boolean): Promise<boolean> {
  if (!follow) {
    await db.delete(follows).where(matches(userId, target));
    return false;
  }
  await db
    .insert(follows)
    .values(target.kind === "problem" ? { userId, problemId: target.id } : { userId, organizationId: target.id })
    .onConflictDoNothing();
  return true;
}
