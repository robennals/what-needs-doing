import { execFileSync } from "node:child_process";
import { runContentSync, syncTarget } from "./syncCli";

/**
 * Runs before `next build` on Vercel (`pnpm vercel-build`). On a production
 * build, it brings the database up to date — migrations, then the seed
 * content and the replies to members in `seed/resolutions.ts`, tagged with
 * this deployment's id (`VERCEL_DEPLOYMENT_ID`) so only its pages show new
 * replies until the next deploy publishes them — so merging a change to the
 * seed files is enough to publish it.
 * Preview builds leave the database alone. If the sync refuses, the build
 * fails and production keeps serving the previous deployment.
 */
if (process.env.VERCEL_ENV === "production") {
  execFileSync("pnpm", ["db:migrate"], { stdio: "inherit" });
  await runContentSync(await syncTarget(), true);
} else {
  console.log(`Not a production build (VERCEL_ENV=${process.env.VERCEL_ENV ?? "unset"}): leaving the database alone.`);
}
