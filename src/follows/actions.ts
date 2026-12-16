"use server";

import { getCurrentUser } from "@/src/auth/session";
import { resolveTarget, type TargetRef } from "@/src/comments/target";
import { getDb } from "@/src/db/client";
import { setFollowing } from "./follows";

export async function follow(ref: TargetRef, on: boolean): Promise<{ following: boolean } | { needs: "sign-in" }> {
  const me = await getCurrentUser();
  if (!me) return { needs: "sign-in" };
  const db = await getDb();
  const target = await resolveTarget(db, ref);
  if (!target) return { following: false };
  return { following: await setFollowing(db, me.id, target, on) };
}
