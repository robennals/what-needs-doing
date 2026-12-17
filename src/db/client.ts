import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { neon } from "@neondatabase/serverless";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-http";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import * as schema from "./schema";

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

const migrationsFolder = path.join(process.cwd(), "drizzle");

async function openPglite(): Promise<Db> {
  const db = drizzlePglite(new PGlite(), { schema });
  await migrate(db, { migrationsFolder });
  return db;
}

/**
 * One database per server process. Kept on globalThis because Next bundles
 * route handlers, server actions and pages separately, each with its own copy
 * of module variables — and they must all see the same in-memory database.
 */
const processWide = globalThis as typeof globalThis & { __whatNeedsDoingDb?: Promise<Db> };

/** In-memory database loaded with the seed graph, plus demo accounts and comments, for running without Neon. */
async function openSeededMemoryDb(): Promise<Db> {
  const [{ seedDb }, { seedGraph }, { seedDemo }] = await Promise.all([
    import("@/seed/seedDb"),
    import("@/seed/graph"),
    import("@/seed/demo/seedDemo"),
  ]);
  const db = await openPglite();
  await seedDb(db, seedGraph);
  await seedDemo(db);
  return db;
}

/**
 * The app's database: Neon when DATABASE_URL is set. Otherwise each server
 * process gets its own in-memory PGlite copy of the seed graph — an on-disk
 * PGlite can't be shared by the several processes `next build` runs.
 * Production builds migrate Neon and sync it to the seed files (`seed/deployBuild.ts`).
 */
export function getDb(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  processWide.__whatNeedsDoingDb ??=
    chooseDatabase({ DATABASE_URL: url, VERCEL_ENV: process.env.VERCEL_ENV }) === "neon" && url
      ? Promise.resolve(drizzleNeon(neon(url), { schema }))
      : openSeededMemoryDb();
  return processWide.__whatNeedsDoingDb;
}

/**
 * Neon when DATABASE_URL is set; otherwise the in-memory seed copy, except
 * in production, where silently serving a throwaway database would lose data.
 */
export function chooseDatabase(env: { DATABASE_URL?: string; VERCEL_ENV?: string }): "neon" | "memory" {
  if (env.DATABASE_URL) return "neon";
  if (env.VERCEL_ENV === "production") throw new Error("DATABASE_URL must be set in production.");
  return "memory";
}

/** A fresh, empty, migrated in-memory database for tests. */
export function createTestDb(): Promise<Db> {
  return openPglite();
}
