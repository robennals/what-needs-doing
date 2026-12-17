import { seedGraph } from "./graph";
import { seedUrls } from "./helpers";

/**
 * Request every source, organization and outside-analysis URL in the seed and report the ones
 * that fail. Run with `pnpm check-links`. Sites that refuse automated
 * requests (401/403/429) are listed separately: check those by hand.
 */

type Outcome = { url: string; status: number | string };

async function check(url: string): Promise<Outcome> {
  const attempt = async (method: "HEAD" | "GET") => {
    const response = await fetch(url, {
      method,
      redirect: "follow",
      signal: AbortSignal.timeout(20_000),
      headers: { "user-agent": "Mozilla/5.0 (link checker for a research map)", accept: "text/html,*/*" },
    });
    await response.body?.cancel();
    return response.status;
  };
  try {
    const status = await attempt("HEAD");
    // Plenty of servers reject HEAD; only trust a failure once GET agrees.
    return { url, status: status < 400 ? status : await attempt("GET") };
  } catch (error) {
    return { url, status: error instanceof Error ? error.message : String(error) };
  }
}

async function main() {
  const urls = seedUrls(seedGraph);
  const outcomes: Outcome[] = [];
  const queue = [...urls];
  await Promise.all(
    Array.from({ length: 8 }, async () => {
      for (let url = queue.shift(); url; url = queue.shift()) outcomes.push(await check(url));
    }),
  );
  const blocked = outcomes.filter((o) => o.status === 401 || o.status === 403 || o.status === 429);
  const broken = outcomes.filter((o) => !blocked.includes(o) && !(typeof o.status === "number" && o.status < 400));
  for (const o of blocked) console.log(`BLOCKED ${o.status} ${o.url}`);
  for (const o of broken) console.log(`BROKEN  ${o.status} ${o.url}`);
  console.log(`${urls.length} URLs: ${urls.length - blocked.length - broken.length} ok, ${blocked.length} blocked, ${broken.length} broken`);
  process.exitCode = broken.length ? 1 : 0;
}

await main();
