import { put } from "@vercel/blob";
import { isLocalMode } from "@/src/env";
import type { PhotoType } from "@/src/auth/limits";

/** Stores a profile photo and returns the URL to show it from: Vercel Blob, or a data URL in local mode. */
export async function storePhoto(userId: string, bytes: Buffer, type: PhotoType): Promise<string> {
  if (isLocalMode()) return `data:${type};base64,${bytes.toString("base64")}`;
  const extension = type.split("/")[1];
  const blob = await put(`avatars/${userId}.${extension}`, bytes, { access: "public", addRandomSuffix: true, contentType: type });
  return blob.url;
}
