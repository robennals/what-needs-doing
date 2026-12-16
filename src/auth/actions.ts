"use server";

import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { getDb } from "@/src/db/client";
import { user } from "@/src/db/schema";
import { isLocalMode } from "@/src/env";
import { getAuth } from "./auth";
import { takeDevPin } from "./devPins";
import { saveProfileFor, type ProfileResult } from "./profile";
import { getCurrentUser } from "./session";

/** Local mode: the PIN just issued to this address, so the sign-in screen can show it. */
export async function devPinFor(email: string): Promise<string | null> {
  if (!isLocalMode()) return null;
  return takeDevPin(email) ?? null;
}

/**
 * Local mode: sign in as a demo account with one click. With no email, signs
 * up a brand-new person (a fresh address each time), who then goes through
 * choosing a name and photo.
 */
export async function signInAsDemo(email: string | null): Promise<{ ok: boolean }> {
  if (!isLocalMode()) return { ok: false };
  email ??= `new-${Date.now().toString(36)}@example.com`;
  const auth = await getAuth();
  await auth.api.sendVerificationOTP({ body: { email, type: "sign-in" } });
  const otp = takeDevPin(email);
  if (!otp) return { ok: false };
  await auth.api.signInEmailOTP({ body: { email, otp }, headers: await headers() });
  return { ok: true };
}

export async function saveProfile(formData: FormData): Promise<ProfileResult> {
  const me = await getCurrentUser();
  if (!me) return { ok: false, error: "Sign in first." };
  const file = formData.get("photo");
  const photo =
    formData.get("removePhoto") === "1"
      ? ("remove" as const)
      : file instanceof File && file.size > 0
        ? { bytes: Buffer.from(await file.arrayBuffer()), type: file.type }
        : undefined;
  return saveProfileFor(await getDb(), me.id, { name: String(formData.get("name") ?? ""), photo });
}

export async function saveEmailPrefs(prefs: { replyEmails: boolean; digestEmails: boolean }): Promise<{ ok: boolean }> {
  const me = await getCurrentUser();
  if (!me) return { ok: false };
  const db = await getDb();
  await db
    .update(user)
    .set({ replyEmails: prefs.replyEmails === true, digestEmails: prefs.digestEmails === true })
    .where(eq(user.id, me.id));
  return { ok: true };
}
