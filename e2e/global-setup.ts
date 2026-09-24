import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { closeDb, openDb } from "../src/db/client";
import { dialectOf } from "../src/db/dialect";
import * as pg from "../src/db/schema/pg";
import * as sqlite from "../src/db/schema/sqlite";

export const E2E_SESSION_TOKEN = "e2e-session-token";

/**
 * Prepares this run's test database (see playwright.config.ts) with one user and a
 * session, so the smoke test can browse the app signed in without a real OAuth provider.
 */
export default async function globalSetup() {
  const url = process.env.E2E_DATABASE!;
  const dialect = dialectOf(url);
  const { users, sessions } = (dialect === "pg" ? pg : sqlite) as unknown as typeof pg;
  const db = await openDb(url, dialect);
  const userId = randomUUID();
  await db.insert(users).values({ id: userId, name: "E2E", email: `e2e-${userId}@example.com` });
  await db.delete(sessions).where(eq(sessions.sessionToken, E2E_SESSION_TOKEN));
  await db.insert(sessions).values({
    sessionToken: E2E_SESSION_TOKEN,
    userId,
    expires: new Date(Date.now() + 24 * 3600 * 1000),
  });
  await closeDb(db);
}
