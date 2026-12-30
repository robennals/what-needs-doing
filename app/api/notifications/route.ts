import { getCurrentUser } from "@/src/auth/session";
import { getDb } from "@/src/db/client";
import { notificationsFor } from "@/src/notifications/store";

export const dynamic = "force-dynamic";

/** The signed-in member's notifications, for the bell in the header (src/ui/notifications/NotificationBell.tsx). */
export async function GET() {
  const me = await getCurrentUser();
  if (!me) return new Response("Unauthorized", { status: 401 });
  return Response.json(await notificationsFor(await getDb(), me.id), { headers: { "Cache-Control": "no-store" } });
}
