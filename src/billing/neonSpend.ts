import { adminEmail } from "@/src/env";
import { sendEmail } from "@/src/email/send";
import { spendAlertEmail } from "@/src/email/templates";

/*
 * A daily check on what Neon (the hosted database) is costing, so a runaway
 * shows up within a day instead of on the invoice. Neon's own spending limit
 * only emails at 80% and 100% of one amount, and Vercel's budgets don't count
 * Neon, so this fills the gap. It reads only the Neon organization named by
 * NEON_ORG_ID, and does nothing unless NEON_API_KEY and NEON_ORG_ID are set.
 */

/** Neon's Launch plan price for one compute unit running for an hour. */
export const DOLLARS_PER_CU_HOUR = 0.106;
/** Email once the month's spending passes this... */
export const MONTHLY_ALERT_DOLLARS = 10;
/** ...or once a single day's compute costs more than this (about $30 a month at that pace). */
export const DAILY_ALERT_DOLLARS = 1;

export type DatabaseUsage = { name: string; computeHours: number; transferBytes: number };

export type NeonSpend = {
  /** The organization's spending so far this billing month, as Neon reports it (1–2 hours behind). */
  monthToDateDollars: number;
  /** Each database's usage on the previous UTC day. */
  yesterday: DatabaseUsage[];
};

export type SpendAlert = { reasons: string[]; spend: NeonSpend };

const API = "https://console.neon.tech/api/v2";

export const computeDollars = (usage: DatabaseUsage) => usage.computeHours * DOLLARS_PER_CU_HOUR;

const dollars = (n: number) => `$${n.toFixed(2)}`;

/** Why the spending needs a look, or null if it doesn't. */
export function spendAlert(spend: NeonSpend): SpendAlert | null {
  const reasons: string[] = [];
  if (spend.monthToDateDollars >= MONTHLY_ALERT_DOLLARS)
    reasons.push(`This month's Neon spending is ${dollars(spend.monthToDateDollars)}, over the ${dollars(MONTHLY_ALERT_DOLLARS)} alert level.`);
  const yesterdayDollars = spend.yesterday.reduce((sum, usage) => sum + computeDollars(usage), 0);
  if (yesterdayDollars > DAILY_ALERT_DOLLARS)
    reasons.push(`Yesterday's database compute cost ${dollars(yesterdayDollars)}, over the ${dollars(DAILY_ALERT_DOLLARS)} a day alert level.`);
  return reasons.length ? { reasons, spend } : null;
}

type Fetch = typeof fetch;

/** Reads the organization's spending and yesterday's per-database usage from Neon's API. */
export async function fetchNeonSpend(apiKey: string, orgId: string, now: Date, fetchFn: Fetch = fetch): Promise<NeonSpend> {
  const get = async <T>(path: string): Promise<T> => {
    const response = await fetchFn(`${API}${path}`, { headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" } });
    if (!response.ok) throw new Error(`Neon API ${path.split("?")[0]} failed: ${response.status} ${(await response.text()).slice(0, 200)}`);
    return (await response.json()) as T;
  };
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000);
  const org = encodeURIComponent(orgId);
  const [limit, projects, consumption] = await Promise.all([
    get<{ current_usage_cents: number | null }>(`/organizations/${org}/billing/spending_limit`),
    get<{ projects: { id: string; name: string }[] }>(`/projects?org_id=${org}&limit=100`),
    get<{
      projects: {
        project_id: string;
        periods: { consumption: { metrics: { metric_name: string; value: number }[] }[] }[];
      }[];
    }>(
      `/consumption_history/v2/projects?org_id=${org}&from=${yesterday.toISOString()}&to=${today.toISOString()}` +
        `&granularity=daily&metrics=compute_unit_seconds,public_network_transfer_bytes&limit=100`,
    ),
  ]);
  const names = new Map(projects.projects.map((p) => [p.id, p.name]));
  return {
    monthToDateDollars: (limit.current_usage_cents ?? 0) / 100,
    yesterday: consumption.projects.map((p) => {
      const metrics = p.periods.flatMap((period) => period.consumption.flatMap((c) => c.metrics));
      const total = (name: string) => metrics.filter((m) => m.metric_name === name).reduce((sum, m) => sum + m.value, 0);
      return {
        name: names.get(p.project_id) ?? p.project_id,
        computeHours: total("compute_unit_seconds") / 3600,
        transferBytes: total("public_network_transfer_bytes"),
      };
    }),
  };
}

/** The daily check: emails the site's editor (ADMIN_EMAIL) if Neon's spending needs a look. */
export async function checkNeonSpend(now: Date, fetchFn: Fetch = fetch): Promise<{ checked: boolean; alerted: boolean }> {
  const apiKey = process.env.NEON_API_KEY;
  const orgId = process.env.NEON_ORG_ID;
  const to = adminEmail();
  if (!apiKey || !orgId || !to) return { checked: false, alerted: false };
  const alert = spendAlert(await fetchNeonSpend(apiKey, orgId, now, fetchFn));
  if (alert) await sendEmail(spendAlertEmail(alert, to));
  return { checked: true, alerted: !!alert };
}
