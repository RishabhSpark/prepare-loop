import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { withDefaultTunables } from "../src/core/settings";
import { closeDb, openDb } from "../src/db/client";
import { hashSecret, TOKEN_TTL_DAYS } from "../src/db/repos/api-tokens";
import { dialectOf } from "../src/db/dialect";
import * as pg from "../src/db/schema/pg";
import * as sqlite from "../src/db/schema/sqlite";

export const E2E_SESSION_TOKEN = "e2e-session-token";
/** An API token for a second, already onboarded user that the CLI tests act as. */
export const E2E_CLI_TOKEN = `olp_e2ecli${"A".repeat(37)}`;
/** A session for an onboarded user that the account-deletion test deletes. */
export const E2E_DELETE_SESSION_TOKEN = "e2e-delete-session-token";
export const E2E_CLI_EMAIL = "cli@example.com";

/**
 * Prepares this run's test database (see playwright.config.ts) with one user and a
 * session, so the smoke test can browse the app signed in without a real OAuth provider,
 * plus an onboarded user with an API token for the CLI tests.
 */
export default async function globalSetup() {
  const url = process.env.E2E_DATABASE!;
  const dialect = dialectOf(url);
  const { users, sessions, userSettings, apiTokens } = (dialect === "pg"
    ? pg
    : sqlite) as unknown as typeof pg;
  const db = await openDb(url, dialect);
  const userId = randomUUID();
  await db.insert(users).values({ id: userId, name: "E2E", email: `e2e-${userId}@example.com` });
  await db.delete(sessions).where(eq(sessions.sessionToken, E2E_SESSION_TOKEN));
  await db.insert(sessions).values({
    sessionToken: E2E_SESSION_TOKEN,
    userId,
    expires: new Date(Date.now() + 24 * 3600 * 1000),
  });

  const cliUserId = randomUUID();
  await db
    .insert(users)
    .values({ id: cliUserId, name: "CLI", email: `${randomUUID()}-${E2E_CLI_EMAIL}` });
  await db.insert(userSettings).values({
    userId: cliUserId,
    ...withDefaultTunables({
      timeZone: "UTC",
      targetDate: null,
      minutesByWeekday: [60, 60, 60, 60, 60, 60, 60],
      dailyNewProblemGoal: 2,
    }),
  });
  await db.delete(apiTokens).where(eq(apiTokens.hash, hashSecret(E2E_CLI_TOKEN)));
  await db.insert(apiTokens).values({
    userId: cliUserId,
    name: "e2e cli",
    prefix: E2E_CLI_TOKEN.slice(0, 12),
    hash: hashSecret(E2E_CLI_TOKEN),
    access: "write",
    expiresAt: new Date(Date.now() + TOKEN_TTL_DAYS * 86_400_000),
  });

  const doomedId = randomUUID();
  await db.insert(users).values({ id: doomedId, name: "Doomed", email: `${doomedId}@example.com` });
  await db.insert(userSettings).values({
    userId: doomedId,
    ...withDefaultTunables({
      timeZone: "UTC",
      targetDate: null,
      minutesByWeekday: [60, 60, 60, 60, 60, 60, 60],
      dailyNewProblemGoal: 2,
    }),
  });
  await db.delete(sessions).where(eq(sessions.sessionToken, E2E_DELETE_SESSION_TOKEN));
  await db.insert(sessions).values({
    sessionToken: E2E_DELETE_SESSION_TOKEN,
    userId: doomedId,
    expires: new Date(Date.now() + 24 * 3600 * 1000),
  });
  await closeDb(db);
}
