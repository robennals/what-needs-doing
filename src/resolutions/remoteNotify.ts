import type { NotifyReport } from "./notify";

/** The live site, which `pnpm suggestions notify` asks to send the emails. */
export const LIVE_SITE = "https://needs.robennals.org";

/**
 * Ask the site at `siteUrl` to run `notify` (see app/api/admin/notify).
 * Problems reaching it come back as a failed report rather than a throw, so
 * the command can print them.
 */
export async function remoteNotify(
  options: { siteUrl: string; secret: string | undefined; send: boolean },
  fetchFn: typeof fetch = fetch,
): Promise<NotifyReport> {
  if (!options.secret) return { ok: false, text: "Set ADMIN_API_SECRET in .env (the same value as in Vercel) to run notify." };
  const response = await fetchFn(`${options.siteUrl}/api/admin/notify`, {
    method: "POST",
    headers: { authorization: `Bearer ${options.secret}`, "content-type": "application/json" },
    body: JSON.stringify({ send: options.send }),
  });
  if (response.status === 401) return { ok: false, text: `${options.siteUrl} refused ADMIN_API_SECRET. Check it matches the value in Vercel.` };
  if (!response.headers.get("content-type")?.includes("application/json")) {
    return { ok: false, text: `${options.siteUrl} answered ${response.status} without a report. Is the deploy with /api/admin/notify live?` };
  }
  const report: NotifyReport = await response.json();
  return report;
}
