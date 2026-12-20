import { timingSafeEqual } from "node:crypto";
import { siteUrl } from "@/src/auth/auth";
import { getDb } from "@/src/db/client";
import { notifyReport } from "@/src/resolutions/notify";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** True when the request carries `Authorization: Bearer <ADMIN_API_SECRET>`. */
function isAdmin(request: Request): boolean {
  const secret = process.env.ADMIN_API_SECRET;
  if (!secret) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const wanted = Buffer.from(`Bearer ${secret}`);
  return given.length === wanted.length && timingSafeEqual(given, wanted);
}

/**
 * `pnpm suggestions notify [--send]` calls this, so the emails go out with
 * the live site's email keys and links. Body: `{ "send": boolean }`.
 */
export async function POST(request: Request) {
  if (!isAdmin(request)) return new Response("Unauthorized", { status: 401 });
  const body: unknown = await request.json().catch(() => null);
  const send = typeof body === "object" && body !== null && "send" in body && body.send === true;
  const report = await notifyReport(await getDb(), { send, baseUrl: siteUrl() });
  return Response.json(report, { status: report.ok ? 200 : 400 });
}
