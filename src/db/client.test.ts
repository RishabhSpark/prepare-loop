import { describe, expect, it } from "vitest";
import {
  assertSchemaCurrent,
  connectDb,
  migratesOnBoot,
  openTestDb,
  SchemaBehindError,
} from "./client";
import { DIALECT } from "./dialect";

describe("migratesOnBoot", () => {
  const env = (e: Record<string, string>) => e as NodeJS.ProcessEnv;

  it("leaves Postgres in production to the release step", () => {
    expect(migratesOnBoot(env({ NODE_ENV: "production" }), "pg")).toBe(false);
  });

  it("migrates on open for SQLite and in development", () => {
    expect(migratesOnBoot(env({ NODE_ENV: "production" }), "sqlite")).toBe(true);
    expect(migratesOnBoot(env({ NODE_ENV: "development" }), "pg")).toBe(true);
    expect(migratesOnBoot(env({}), "pg")).toBe(true);
  });

  it("can be forced either way with MIGRATE_ON_BOOT", () => {
    expect(migratesOnBoot(env({ NODE_ENV: "production", MIGRATE_ON_BOOT: "true" }), "pg")).toBe(
      true,
    );
    expect(migratesOnBoot(env({ NODE_ENV: "development", MIGRATE_ON_BOOT: "false" }), "pg")).toBe(
      false,
    );
  });
});

describe("assertSchemaCurrent", () => {
  it("passes on a migrated database", async () => {
    const db = await openTestDb();
    await expect(assertSchemaCurrent(db)).resolves.toBeUndefined();
  });

  it.skipIf(DIALECT === "pg")("fails with a clear message on an unmigrated database", async () => {
    const db = await connectDb(":memory:", "sqlite");
    const error = await assertSchemaCurrent(db, "sqlite").catch((e) => e);
    expect(error).toBeInstanceOf(SchemaBehindError);
    expect(error.message).toContain("db:deploy");
    expect(error.message).toMatch(/^The database has 0 of \d+ migrations applied/);
  });
});
