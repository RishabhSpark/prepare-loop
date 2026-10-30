import { eq } from "drizzle-orm";
import type { Db } from "../client";
import { users } from "../schema";

/**
 * Permanently deletes a user and everything under them: every table references `users`
 * with `ON DELETE CASCADE` (directly or through a parent), so one delete removes their
 * data, sessions, linked sign-in accounts and API tokens. `account.test.ts` fails if a new
 * table is added that this would leave rows behind in.
 */
export async function deleteAccount(db: Db, userId: string): Promise<void> {
  await db.delete(users).where(eq(users.id, userId));
}
