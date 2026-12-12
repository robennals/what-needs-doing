import { eq } from "drizzle-orm";
import type { Db } from "@/src/db/client";
import { user } from "@/src/db/schema";
import { checkName, checkPhoto, ModerationUnavailableError } from "@/src/moderation/check";
import { storePhoto } from "@/src/photos/store";
import { isPhotoType, MAX_NAME_LENGTH, MAX_PHOTO_BYTES, type PhotoType } from "./limits";

export type ProfileInput = {
  name: string;
  /** A new photo, or "remove" to clear it, or undefined to keep the current one. */
  photo?: { bytes: Buffer; type: string } | "remove";
};

export type ProfileResult = { ok: true; name: string; image: string | null } | { ok: false; error: string };

/** Check and save a person's name and photo. Anything the abuse check doesn't call fine is refused. */
export async function saveProfileFor(db: Db, userId: string, input: ProfileInput): Promise<ProfileResult> {
  const name = input.name.trim().replace(/\s+/g, " ");
  if (!name) return { ok: false, error: "Choose a name." };
  if (name.length > MAX_NAME_LENGTH) return { ok: false, error: `Names can be up to ${MAX_NAME_LENGTH} characters.` };
  let photo: { bytes: Buffer; type: PhotoType } | undefined;
  if (input.photo && input.photo !== "remove") {
    const { bytes, type } = input.photo;
    if (!isPhotoType(type)) return { ok: false, error: "Photos must be JPEG, PNG or WebP." };
    if (bytes.length > MAX_PHOTO_BYTES) return { ok: false, error: "Photos can be up to 2 MB." };
    photo = { bytes, type };
  }

  const [current] = await db.select({ name: user.name, image: user.image }).from(user).where(eq(user.id, userId));
  try {
    if (name !== current?.name) {
      const verdict = await checkName(name);
      if (verdict.verdict !== "fine") return { ok: false, error: `That name can't be used: ${verdict.reason}` };
    }
    if (photo) {
      const verdict = await checkPhoto(photo.bytes, photo.type);
      if (verdict.verdict !== "fine") return { ok: false, error: `That photo can't be used: ${verdict.reason}` };
    }
  } catch (error) {
    if (error instanceof ModerationUnavailableError) return { ok: false, error: error.message };
    throw error;
  }

  const image = input.photo === "remove" ? null : photo ? await storePhoto(userId, photo.bytes, photo.type) : (current?.image ?? null);
  await db.update(user).set({ name, image, updatedAt: new Date() }).where(eq(user.id, userId));
  return { ok: true, name, image };
}
