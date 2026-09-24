import { describe, expect, it } from "vitest";
import { count, getTableColumns, getTableName, type Table } from "drizzle-orm";
import { openTestDb } from "./client";
import { dialectOf } from "./dialect";
import { problems, users } from "./schema";
import * as pg from "./schema/pg";
import * as sqlite from "./schema/sqlite";

describe("database", () => {
  it("applies migrations and enforces foreign keys with cascades", async () => {
    const db = await openTestDb();
    const [user] = await db.insert(users).values({ email: "a@example.com" }).returning();
    await db.insert(problems).values({ userId: user!.id, title: "Two Sum", difficulty: "easy" });

    const error = await db
      .insert(problems)
      .values({ userId: "missing", title: "x", difficulty: "easy" })
      .then(
        () => null,
        (e: unknown) => e,
      );
    expect(String((error as Error | null)?.cause)).toMatch(/foreign key/i);

    await db.delete(users);
    expect((await db.select({ n: count() }).from(problems))[0]?.n).toBe(0);
  });
});

describe("dialect", () => {
  it("is Postgres for postgres URLs and SQLite otherwise", () => {
    expect(dialectOf("postgres://u:p@localhost/db")).toBe("pg");
    expect(dialectOf("postgresql://localhost/db")).toBe("pg");
    expect(dialectOf("offer-loop.db")).toBe("sqlite");
    expect(dialectOf(undefined)).toBe("sqlite");
  });
});

describe("schemas", () => {
  const tables = (mod: Record<string, unknown>) =>
    Object.fromEntries(
      Object.entries(mod)
        .filter(([, v]) => v && typeof v === "object" && Symbol.for("drizzle:IsDrizzleTable") in v)
        .map(([k, v]) => {
          const t = v as Table;
          const cols = Object.entries(getTableColumns(t)).map(([key, c]) => [
            key,
            { name: c.name, notNull: c.notNull, hasDefault: c.hasDefault, dataType: c.dataType },
          ]);
          return [k, { name: getTableName(t), cols: Object.fromEntries(cols) }];
        }),
    );

  it("SQLite and Postgres define the same tables, columns and value types", () => {
    const a = tables(sqlite);
    const b = tables(pg);
    expect(Object.keys(a).length).toBeGreaterThan(25);
    // Integer money columns are bigints in Postgres but plain numbers in JS either way.
    const normalise = (s: typeof a) =>
      JSON.parse(JSON.stringify(s).replace(/"dataType":"bigint"/g, '"dataType":"number"'));
    expect(normalise(b)).toEqual(normalise(a));
  });
});
