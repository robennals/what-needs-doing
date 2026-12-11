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

let shared: Promise<Db> | undefined;

/** In-memory database loaded with the seed graph, for running without Neon. */
async function openSeededMemoryDb(): Promise<Db> {
  const [{ seedDb }, { seedGraph }] = await Promise.all([import("@/seed/seedDb"), import("@/seed/graph")]);
  const db = await openPglite();
  await seedDb(db, seedGraph);
  return db;
}

/**
 * The app's database: Neon when DATABASE_URL is set. Otherwise each server
 * process gets its own in-memory PGlite copy of the seed graph — an on-disk
 * PGlite can't be shared by the several processes `next build` runs.
 * Neon is migrated with `pnpm db:migrate` and loaded with `pnpm seed`.
 */
export function getDb(): Promise<Db> {
  shared ??= process.env.DATABASE_URL
    ? Promise.resolve(drizzleNeon(neon(process.env.DATABASE_URL), { schema }))
    : openSeededMemoryDb();
  return shared;
}

/** A fresh, empty, migrated in-memory database for tests. */
export function createTestDb(): Promise<Db> {
  return openPglite();
}
