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

async function openPglite(dataDir?: string): Promise<Db> {
  const db = drizzlePglite(new PGlite(dataDir), { schema });
  await migrate(db, { migrationsFolder });
  return db;
}

let shared: Promise<Db> | undefined;

/**
 * The app's database: Neon when DATABASE_URL is set, otherwise a local
 * PGlite database in .pglite/ so the app runs before a Neon database exists.
 * Neon migrations are applied with `pnpm db:migrate`, not here.
 */
export function getDb(): Promise<Db> {
  shared ??= process.env.DATABASE_URL
    ? Promise.resolve(drizzleNeon(neon(process.env.DATABASE_URL), { schema }))
    : openPglite(path.join(process.cwd(), ".pglite"));
  return shared;
}

/** A fresh, empty, migrated in-memory database for tests. */
export function createTestDb(): Promise<Db> {
  return openPglite();
}
