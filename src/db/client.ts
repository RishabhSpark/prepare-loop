import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import path from "node:path";
import * as schema from "./schema";

export type Db = BetterSQLite3Database<typeof schema>;

export const MIGRATIONS_FOLDER = path.join(process.cwd(), "drizzle");

export function openDb(filename: string): Db {
  const sqlite = new Database(filename);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  return drizzle(sqlite, { schema });
}

/** A fresh, fully migrated in-memory database — for tests. */
export function openTestDb(): Db {
  const db = openDb(":memory:");
  migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  return db;
}

const globalForDb = globalThis as unknown as { db?: Db };

/**
 * The app's database, opened once per server process (survives dev hot reloads).
 * Pending migrations are applied on first open, so pulling new code never leaves the
 * schema behind.
 */
export function getDb(): Db {
  if (!globalForDb.db) {
    const db = openDb(process.env.DATABASE_URL ?? "offer-loop.db");
    migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
    globalForDb.db = db;
  }
  return globalForDb.db;
}
