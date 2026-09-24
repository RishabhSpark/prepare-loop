import { randomUUID } from "node:crypto";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

export const E2E_SESSION_TOKEN = "e2e-session-token";

/**
 * Prepares this run's test database (see playwright.config.ts) with one user and a session, so the smoke test can
 * browse the app signed in without a real OAuth provider.
 */
export default function globalSetup() {
  const file = path.join(process.cwd(), process.env.E2E_DATABASE!);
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
