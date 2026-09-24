import { randomUUID } from "node:crypto";
import { existsSync, rmSync } from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

export const E2E_SESSION_TOKEN = "e2e-session-token";

/**
 * Creates a fresh test database with one user and a valid session, so the smoke test can
 * browse the app signed in without a real OAuth provider.
 */
export default function globalSetup() {
  const file = path.join(process.cwd(), "e2e.db");
  for (const suffix of ["", "-wal", "-shm", "-journal"]) {
    if (existsSync(file + suffix)) rmSync(file + suffix);
  }
  const sqlite = new Database(file);
  sqlite.pragma("journal_mode = WAL");
  migrate(drizzle(sqlite), { migrationsFolder: path.join(process.cwd(), "drizzle") });
  const userId = randomUUID();
  sqlite
    .prepare("insert into users (id, name, email) values (?, ?, ?)")
    .run(userId, "E2E", "e2e@example.com");
  sqlite
    .prepare("insert into sessions (session_token, user_id, expires) values (?, ?, ?)")
    .run(E2E_SESSION_TOKEN, userId, Date.now() + 24 * 3600 * 1000);
  sqlite.close();
}
