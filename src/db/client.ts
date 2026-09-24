import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import path from "node:path";
import { DIALECT, type Dialect } from "./dialect";

/**
 * The database handle. At runtime it's SQLite (libSQL) or Postgres depending on
 * `DATABASE_URL`; it's typed as Postgres because both schemas expose the same columns and
 * value types, and every query is awaited, so repos are written once for both.
 */
export type Db = PgDatabase<PgQueryResultHKT>;

export const MIGRATIONS_ROOT = path.join(process.cwd(), "drizzle");
export const migrationsFolder = (dialect: Dialect) => path.join(MIGRATIONS_ROOT, dialect);

/** Opens and migrates the database at `url` (a SQLite file path or a postgres:// URL). */
export async function openDb(url: string, dialect: Dialect = DIALECT): Promise<Db> {
  if (dialect === "pg") {
    const { Pool } = await import("pg");
    const { drizzle } = await import("drizzle-orm/node-postgres");
    const { migrate } = await import("drizzle-orm/node-postgres/migrator");
    const db = drizzle(new Pool({ connectionString: url }));
    await migrate(db, { migrationsFolder: migrationsFolder("pg") });
    return db as unknown as Db;
  }
  const { createClient } = await import("@libsql/client");
  const { drizzle } = await import("drizzle-orm/libsql");
  const { migrate } = await import("drizzle-orm/libsql/migrator");
  const client = createClient({ url: url === ":memory:" ? url : `file:${url}` });
  // libSQL turns foreign keys on for every connection it opens.
  if (url !== ":memory:") await client.execute("PRAGMA journal_mode = WAL");
  const db = drizzle(client);
  await migrate(db, { migrationsFolder: migrationsFolder("sqlite") });
  return db as unknown as Db;
}

/** Closes the connection (pool) behind `db` — for scripts; the app keeps its open. */
export async function closeDb(db: Db): Promise<void> {
  const client = (db as unknown as { $client: { end?: () => Promise<void>; close?: () => void } })
    .$client;
  if (client.end) await client.end();
  else client.close?.();
}

let testPg: Promise<Db> | undefined;

/**
 * A fresh, fully migrated in-memory database — for tests. SQLite by default; Postgres
 * (PGlite, in process) when `DB_DIALECT=pg`. Migrating Postgres is slow, so it's migrated
 * once per test file and emptied for each call; don't hold two test databases at once.
 */
export async function openTestDb(): Promise<Db> {
  if (DIALECT !== "pg") return openDb(":memory:", "sqlite");
  testPg ??= (async () => {
    const { PGlite } = await import("@electric-sql/pglite");
    const { drizzle } = await import("drizzle-orm/pglite");
    const { migrate } = await import("drizzle-orm/pglite/migrator");
    const db = drizzle(new PGlite());
    await migrate(db, { migrationsFolder: migrationsFolder("pg") });
    return db as unknown as Db;
  })();
  const db = await testPg;
  const { sql } = await import("drizzle-orm");
  const { rows } = (await db.execute(
    sql`select quote_ident(tablename) as name from pg_tables where schemaname = 'public'`,
  )) as unknown as { rows: { name: string }[] };
  const names = rows.map((r) => r.name).join(", ");
  await db.execute(sql.raw(`truncate table ${names} cascade`));
  return db;
}

const globalForDb = globalThis as unknown as { db?: Promise<Db> };

/**
 * The app's database, opened once per server process (survives dev hot reloads).
 * Pending migrations are applied on first open, so pulling new code never leaves the
 * schema behind.
 */
export function getDb(): Promise<Db> {
  globalForDb.db ??= openDb(process.env.DATABASE_URL ?? "offer-loop.db")
    .then(async (db) => {
      // Built-in problem lists live in code; bring the database in line once per start.
      const { ensureSystemLists } = await import("./repos/lists");
      await ensureSystemLists(db);
      return db;
    })
    .catch((error) => {
      globalForDb.db = undefined;
      throw error;
    });
  return globalForDb.db;
}
