import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { sql } from "drizzle-orm";
import { DIALECT, dialectOf, type Dialect } from "./dialect";

/**
 * The database handle. At runtime it's SQLite (libSQL) or Postgres depending on
 * `DATABASE_URL`; it's typed as Postgres because both schemas expose the same columns and
 * value types, and every query is awaited, so repos are written once for both.
 */
export type Db = PgDatabase<PgQueryResultHKT>;

export const MIGRATIONS_ROOT = path.join(process.cwd(), "drizzle");
export const migrationsFolder = (dialect: Dialect) => path.join(MIGRATIONS_ROOT, dialect);

/**
 * Connects to the database at `url` (a SQLite file path or a postgres:// URL) without
 * changing its schema. Use `openDb` to also bring it up to date.
 */
export async function connectDb(url: string, dialect: Dialect = DIALECT): Promise<Db> {
  if (dialect === "pg") {
    const { Pool } = await import("pg");
    const { drizzle } = await import("drizzle-orm/node-postgres");
    const max = Number(process.env.DATABASE_POOL_MAX) || 10;
    return drizzle(new Pool({ connectionString: url, max })) as unknown as Db;
  }
  const { createClient } = await import("@libsql/client");
  const { drizzle } = await import("drizzle-orm/libsql");
  const client = createClient({ url: url === ":memory:" ? url : `file:${url}` });
  // libSQL turns foreign keys on for every connection it opens.
  if (url !== ":memory:") await client.execute("PRAGMA journal_mode = WAL");
  return drizzle(client) as unknown as Db;
}

/** Applies pending migrations. */
export async function migrateDb(db: Db, dialect: Dialect = DIALECT): Promise<void> {
  if (dialect === "pg") {
    const { migrate } = await import("drizzle-orm/node-postgres/migrator");
    await migrate(db as never, { migrationsFolder: migrationsFolder("pg") });
  } else {
    const { migrate } = await import("drizzle-orm/libsql/migrator");
    await migrate(db as never, { migrationsFolder: migrationsFolder("sqlite") });
  }
}

/** Opens and migrates the database at `url`. */
export async function openDb(url: string, dialect: Dialect = DIALECT): Promise<Db> {
  const db = await connectDb(url, dialect);
  await migrateDb(db, dialect);
  return db;
}

/**
 * Content that lives in code but is read from the database: the built-in problem lists and
 * the release notes. Idempotent; run by the release step, and on start where the app
 * migrates itself.
 */
async function syncBuiltInContent(db: Db): Promise<void> {
  const { ensureSystemLists } = await import("./repos/lists");
  const { ensureReleaseNotes } = await import("./repos/release-notes");
  await ensureSystemLists(db);
  await ensureReleaseNotes(db);
}

/**
 * The release step: migrate, then sync the built-in content (problem lists, release notes). Run it once per release (`npm run db:deploy`), before the new version takes traffic.
 */
export async function migrateDatabase(url: string, dialect: Dialect = dialectOf(url)) {
  const db = await openDb(url, dialect);
  try {
    await syncBuiltInContent(db);
  } finally {
    await closeDb(db);
  }
}

/**
 * Whether the app migrates the database itself when it first connects. Production on
 * Postgres leaves that to the release step (`npm run db:deploy`), so several instances
 * never race on a migration. SQLite and development migrate on open. `MIGRATE_ON_BOOT`
 * (`true` or `false`) overrides either way.
 */
export function migratesOnBoot(env: NodeJS.ProcessEnv = process.env, dialect: Dialect = DIALECT) {
  if (env.MIGRATE_ON_BOOT === "true") return true;
  if (env.MIGRATE_ON_BOOT === "false") return false;
  return !(dialect === "pg" && env.NODE_ENV === "production");
}

export class SchemaBehindError extends Error {
  constructor(applied: number, expected: number) {
    super(
      `The database has ${applied} of ${expected} migrations applied. Run \`npm run db:deploy\` ` +
        "(the release step) before starting this version, or set MIGRATE_ON_BOOT=true.",
    );
    this.name = "SchemaBehindError";
  }
}

/** Throws `SchemaBehindError` if the database is missing migrations this code expects. */
export async function assertSchemaCurrent(db: Db, dialect: Dialect = DIALECT): Promise<void> {
  let expected: number;
  try {
    const journal = await readFile(
      path.join(migrationsFolder(dialect), "meta", "_journal.json"),
      "utf8",
    );
    expected = (JSON.parse(journal) as { entries: unknown[] }).entries.length;
  } catch {
    return; // Journal not bundled: can't tell, so don't block startup.
  }
  let applied = 0;
  try {
    if (dialect === "pg") {
      const result = (await db.execute(
        sql`select count(*) as n from drizzle."__drizzle_migrations"`,
      )) as unknown as { rows: { n: number | string }[] };
      applied = Number(result.rows[0]?.n ?? 0);
    } else {
      // The SQLite driver has no `execute`; `all` returns the rows.
      const sqlite = db as unknown as { all(q: unknown): Promise<Record<string, unknown>[]> };
      const rows = await sqlite.all(sql`select count(*) as n from "__drizzle_migrations"`);
      applied = Number(rows[0]?.n ?? 0);
    }
  } catch {
    applied = 0; // No migrations table yet: nothing has been applied.
  }
  if (applied < expected) throw new SchemaBehindError(applied, expected);
}

/** Resolves if the database answers a trivial query within `timeoutMs`, otherwise rejects. */
export async function pingDb(db: Db, timeoutMs = 2000, dialect: Dialect = DIALECT): Promise<void> {
  const query =
    dialect === "pg"
      ? db.execute(sql`select 1`)
      : (db as unknown as { all(q: unknown): Promise<unknown> }).all(sql`select 1`);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("Database ping timed out")), timeoutMs);
  });
  try {
    await Promise.race([query, timeout]);
  } finally {
    clearTimeout(timer);
  }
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
 * Pending migrations are applied on first open unless `migratesOnBoot()` says the release
 * step owns that (production on Postgres), in which case the schema is only checked.
 */
export function getDb(): Promise<Db> {
  globalForDb.db ??= (async () => {
    const url = process.env.DATABASE_URL ?? "prepare-loop.db";
    if (!migratesOnBoot()) {
      const db = await connectDb(url);
      await assertSchemaCurrent(db);
      return db;
    }
    const db = await openDb(url);
    await syncBuiltInContent(db);
    return db;
  })().catch((error) => {
    globalForDb.db = undefined;
    throw error;
  });
  return globalForDb.db;
}
