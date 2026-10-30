import { getTableName, is, sql } from "drizzle-orm";
import { PgTable } from "drizzle-orm/pg-core";
import { SQLiteTable } from "drizzle-orm/sqlite-core";
import { describe, expect, it } from "vitest";
import type { Db } from "../client";
import { openTestDb } from "../client";
import * as schema from "../schema";
import { createUser } from "../test-helpers";
import { seedUserData } from "../test-seed";
import { deleteAccount } from "./account";

/** Row count of every table in the schema, by table name. */
async function countRows(db: Db) {
  const counts: Record<string, number> = {};
  for (const table of Object.values(schema)) {
    if (!is(table, PgTable) && !is(table, SQLiteTable)) continue;
    const rows = await db.select({ n: sql<number>`count(*)` }).from(table as PgTable);
    counts[getTableName(table as PgTable)] = Number(rows[0].n);
  }
  return counts;
}

describe("deleteAccount", () => {
  it("removes everything the user has, and nothing of anyone else's", async () => {
    const db = await openTestDb();
    const bob = await createUser(db);
    await seedUserData(db, bob);
    const alice = await createUser(db);
    const before = await countRows(db);

    await seedUserData(db, alice);
    const during = await countRows(db);
    // The seed really did fill many tables, so the equality below means something.
    expect(
      Object.values(during).filter((n, i) => n > Object.values(before)[i]).length,
    ).toBeGreaterThan(15);

    await deleteAccount(db, alice);
    // Back to exactly where it was before alice had data: no orphans in any table.
    expect(await countRows(db)).toEqual({ ...before, users: before.users - 1 });
  });
});
