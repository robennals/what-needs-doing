import { put } from "@vercel/blob";
import { isLocalMode } from "@/src/env";
import type { PhotoType } from "@/src/moderation/check";

export const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
export const PHOTO_TYPES: PhotoType[] = ["image/jpeg", "image/png", "image/webp"];

/** Stores a profile photo and returns the URL to show it from: Vercel Blob, or a data URL in local mode. */
export async function storePhoto(userId: string, bytes: Buffer, type: PhotoType): Promise<string> {
  if (isLocalMode()) return `data:${type};base64,${bytes.toString("base64")}`;
  const extension = type.split("/")[1];
  const blob = await put(`avatars/${userId}.${extension}`, bytes, { access: "public", addRandomSuffix: true, contentType: type });
  return blob.url;
}
