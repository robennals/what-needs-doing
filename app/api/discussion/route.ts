import { unstable_cache } from "next/cache";
import { getCurrentUser } from "@/src/auth/session";
import { getPreview } from "@/src/comments/queries";
import { parseTargetRef, publicPreviewTag, resolveTarget, type TargetRef } from "@/src/comments/target";
import { getDb } from "@/src/db/client";
import { isFollowing } from "@/src/follows/follows";

export const dynamic = "force-dynamic";

/** At most a day old, so a commenter's new name or photo shows up even if no comment on the page changes. */
const DAY_IN_SECONDS = 86400;

/**
 * The preview as signed-out visitors see it, or null if there's no such topic.
 * Kept in Next's data cache, so signed-out visitors and crawlers don't reach
 * the database; changing a comment expires it by its tag (see
 * `refreshPublicPreview`). That cache outlives deploys, so the key includes
 * the deploy, so a deploy that changes the preview's shape can't serve the old one.
 */
function publicPreview(ref: TargetRef) {
  return unstable_cache(
    async () => {
      const db = await getDb();
      const target = await resolveTarget(db, ref);
      return target ? { preview: await getPreview(db, target, null), following: false } : null;
    },
    ["discussion-preview", process.env.VERCEL_DEPLOYMENT_ID ?? "local", ref.kind, ref.slug],
    { tags: [publicPreviewTag(ref)], revalidate: DAY_IN_SECONDS },
  )();
}

/** The comment preview and heart state for a pre-built topic page. */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const ref = parseTargetRef(params.get("kind"), params.get("slug"));
  if (!ref) return new Response("Bad request", { status: 400 });
  // Without a session cookie this doesn't touch the database.
  const me = await getCurrentUser();
  const body = me ? await personalPreview(ref, me.id) : await publicPreview(ref);
  return body ? Response.json(body, { headers: { "Cache-Control": "no-store" } }) : new Response("Not found", { status: 404 });
}

/** The preview with the viewer's own held-back comments, and whether they follow the topic. */
async function personalPreview(ref: TargetRef, viewerId: string) {
  const db = await getDb();
  const target = await resolveTarget(db, ref);
  if (!target) return null;
  const [preview, following] = await Promise.all([getPreview(db, target, viewerId), isFollowing(db, viewerId, target)]);
  return { preview, following };
}
