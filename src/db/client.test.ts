import { describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import { openTestDb } from "./client";
import { problems, users } from "./schema";

describe("database", () => {
  it("applies migrations and enforces foreign keys with cascades", () => {
    const db = openTestDb();
    const [user] = db.insert(users).values({ email: "a@example.com" }).returning().all();
    db.insert(problems).values({ userId: user!.id, title: "Two Sum", difficulty: "easy" }).run();

    expect(() =>
      db.insert(problems).values({ userId: "missing", title: "x", difficulty: "easy" }).run(),
    ).toThrow(/FOREIGN KEY/);

    db.delete(users).run();
    expect(
      db
        .select({ n: sql<number>`count(*)` })
        .from(problems)
        .get()?.n,
    ).toBe(0);
  });
});
