import { getCurrentUser } from "@/src/auth/session";

export const dynamic = "force-dynamic";

/** The signed-in person, for the client components on pre-built pages. */
export async function GET() {
  const me = await getCurrentUser();
  return Response.json({ viewer: me && { id: me.id, name: me.name, image: me.image } }, { headers: { "Cache-Control": "no-store" } });
}
