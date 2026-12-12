import { getCurrentUser } from "@/src/auth/session";
import { getPreview } from "@/src/comments/queries";
import { isTargetRef, resolveTarget } from "@/src/comments/target";
import { getDb } from "@/src/db/client";
import { isFollowing } from "@/src/follows/follows";

export const dynamic = "force-dynamic";

/** The comment preview and heart state for a pre-built topic page. */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const ref = { kind: params.get("kind"), slug: params.get("slug") };
  if (!isTargetRef(ref)) return new Response("Bad request", { status: 400 });
  const db = await getDb();
  const [target, me] = await Promise.all([resolveTarget(db, ref), getCurrentUser()]);
  if (!target) return new Response("Not found", { status: 404 });
  const [preview, following] = await Promise.all([
    getPreview(db, target, me?.id ?? null),
    me ? isFollowing(db, me.id, target) : false,
  ]);
  return Response.json({ preview, following }, { headers: { "Cache-Control": "no-store" } });
}
