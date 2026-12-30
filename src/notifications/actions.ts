"use server";

import { getCurrentUser } from "@/src/auth/session";
import { getDb } from "@/src/db/client";
import { markAllRead } from "./store";

/** The member opened their notifications panel, so everything in it has been seen. */
export async function markNotificationsRead(): Promise<void> {
  const me = await getCurrentUser();
  if (me) await markAllRead(await getDb(), me.id);
}
