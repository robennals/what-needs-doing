import { afterEach, describe, expect, it, vi } from "vitest";
import { spendAlertEmail } from "@/src/email/templates";
import { checkNeonSpend, fetchNeonSpend, spendAlert, type NeonSpend } from "./neonSpend";

const quiet: NeonSpend = { monthToDateDollars: 0.14, yesterday: [{ name: "site-db", computeHours: 1.1, transferBytes: 90e6 }] };

describe("spendAlert", () => {
  it("stays quiet at normal usage", () => {
    expect(spendAlert(quiet)).toBeNull();
  });

  it("alerts once the month passes $10", () => {
    expect(spendAlert({ ...quiet, monthToDateDollars: 10 })?.reasons).toEqual([
      "This month's Neon spending is $10.00, over the $10.00 alert level.",
    ]);
  });

  it("alerts when one day's compute across all databases costs over $1", () => {
    const busy = { monthToDateDollars: 3, yesterday: [{ name: "a", computeHours: 6, transferBytes: 0 }, { name: "b", computeHours: 4, transferBytes: 0 }] };
    expect(spendAlert(busy)?.reasons).toEqual(["Yesterday's database compute cost $1.06, over the $1.00 a day alert level."]);
  });
});

/** Answers like Neon's API, and records every URL asked for. */
function fakeNeon() {
  const urls: string[] = [];
  const fetchFn = vi.fn(async (input: string | URL | Request, _init?: RequestInit) => {
    const url = String(input);
    urls.push(url);
    const body = url.includes("/billing/spending_limit")
      ? { current_usage_cents: 1234 }
      : url.includes("/consumption_history/")
        ? {
            projects: [
              {
                project_id: "proj-1",
                periods: [
                  {
                    consumption: [
                      {
                        metrics: [
                          { metric_name: "compute_unit_seconds", value: 7200 },
                          { metric_name: "public_network_transfer_bytes", value: 5e6 },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          }
        : { projects: [{ id: "proj-1", name: "site-db" }] };
    return Response.json(body);
  });
  return { urls, fetchFn };
}

describe("fetchNeonSpend", () => {
  it("reads the month's spending and yesterday's usage, asking only about the given organization", async () => {
    const { urls, fetchFn } = fakeNeon();
    const spend = await fetchNeonSpend("key", "org-mine", new Date("2026-12-19T15:00:00Z"), fetchFn);
    expect(spend).toEqual({ monthToDateDollars: 12.34, yesterday: [{ name: "site-db", computeHours: 2, transferBytes: 5e6 }] });
    expect(urls).toHaveLength(3);
    for (const url of urls) expect(url).toContain("org-mine");
    expect(urls.find((u) => u.includes("consumption_history"))).toContain("from=2026-12-18T00:00:00.000Z&to=2026-12-19T00:00:00.000Z");
    expect(fetchFn.mock.calls[0][1]).toMatchObject({ headers: { Authorization: "Bearer key" } });
  });

  it("fails loudly when Neon refuses", async () => {
    const fetchFn = vi.fn(async () => new Response("no", { status: 403 }));
    await expect(fetchNeonSpend("key", "org", new Date(), fetchFn)).rejects.toThrow("Neon API /organizations/org/billing/spending_limit failed: 403 no");
  });
});

describe("checkNeonSpend", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("does nothing until the key, organization and editor's email are all set", async () => {
    const { fetchFn } = fakeNeon();
    vi.stubEnv("NEON_API_KEY", "key");
    vi.stubEnv("NEON_ORG_ID", "");
    vi.stubEnv("ADMIN_EMAIL", "editor@example.com");
    expect(await checkNeonSpend(new Date(), fetchFn)).toEqual({ checked: false, alerted: false });
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("emails the editor when spending is over an alert level", async () => {
    const { fetchFn } = fakeNeon();
    vi.stubEnv("NEON_API_KEY", "key");
    vi.stubEnv("NEON_ORG_ID", "org-mine");
    vi.stubEnv("ADMIN_EMAIL", "editor@example.com");
    const logged = vi.spyOn(console, "info").mockImplementation(() => {});
    expect(await checkNeonSpend(new Date(), fetchFn)).toEqual({ checked: true, alerted: true });
    expect(logged.mock.calls[0][0]).toContain("[email] to editor@example.com: Neon spending alert: $12.34 so far this month");
    logged.mockRestore();
  });
});

describe("spendAlertEmail", () => {
  it("lists yesterday's databases, costliest first", () => {
    const spend = { monthToDateDollars: 11, yesterday: [{ name: "small", computeHours: 0.5, transferBytes: 1e6 }, { name: "big", computeHours: 20, transferBytes: 3e9 }] };
    const email = spendAlertEmail({ reasons: ["Over."], spend }, "editor@example.com");
    expect(email.subject).toBe("Neon spending alert: $11.00 so far this month");
    expect(email.text).toContain("Over.\n\nYesterday, by database:\n  big: 20.0 compute-hours ($2.12), 3000 MB sent\n  small: 0.5 compute-hours ($0.05), 1 MB sent");
    expect(email.html).toContain("<li>big: 20.0 compute-hours ($2.12), 3000 MB sent</li><li>small:");
  });
});
