import { checkNeonSpend } from "@/src/billing/neonSpend";

export const dynamic = "force-dynamic";

/** Called once a day by the "neon-spend" Vercel Schedule (see vercel.json). */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  return Response.json(await checkNeonSpend(new Date()));
}
