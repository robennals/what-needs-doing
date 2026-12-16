import { siteUrl } from "@/src/auth/auth";
import { getDb } from "@/src/db/client";
import { sendDigests } from "@/src/digest/gather";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Called once a day by the "daily-digest" Vercel Schedule (see vercel.json). */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  const result = await sendDigests(await getDb(), new Date(), siteUrl());
  return Response.json(result);
}
