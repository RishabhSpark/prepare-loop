import { beforeEach, describe, expect, it } from "vitest";
import { openTestDb, type Db } from "../client";
import { createUser } from "../test-helpers";
import { NotFoundError } from "./errors";
import { createPractice, deletePractice, listPractices, updatePractice } from "./sd-practices";

const today = "2026-09-24";

describe("system design practice repository", () => {
  let db: Db;
  let alice: string;
  let bob: string;

  beforeEach(async () => {
    db = await openTestDb();
    alice = await createUser(db);
    bob = await createUser(db);
  });

  it("logs sessions newest first", async () => {
    await createPractice(
      db,
      alice,
      { problemName: "URL shortener", date: "2026-09-20", selfRating: 3 },
      today,
    );
    await createPractice(
      db,
      alice,
      {
        problemName: " Rate limiter ",
        date: "2026-09-22",
        selfRating: 2,
        missed: "token bucket vs sliding log",
      },
      today,
    );
    expect((await listPractices(db, alice)).map((p) => [p.problemName, p.date, p.missed])).toEqual([
      ["Rate limiter", "2026-09-22", "token bucket vs sliding log"],
      ["URL shortener", "2026-09-20", ""],
    ]);
  });

  it("validates input", async () => {
    const ok = { problemName: "Chat", date: today, selfRating: 3 };
    await expect(
      async () => await createPractice(db, alice, { ...ok, problemName: " " }, today),
    ).rejects.toThrow();
    await expect(
      async () => await createPractice(db, alice, { ...ok, date: "2026-09-25" }, today),
    ).rejects.toThrow(/future/);
    await expect(
      async () => await createPractice(db, alice, { ...ok, selfRating: 7 }, today),
    ).rejects.toThrow();
  });

  it("updates, deletes and keeps users apart", async () => {
    const p = await createPractice(
      db,
      alice,
      { problemName: "Feed", date: today, selfRating: 2 },
      today,
    );
    await expect(
      async () =>
        await updatePractice(
          db,
          bob,
          p.id,
          { problemName: "x", date: today, selfRating: 1 },
          today,
        ),
    ).rejects.toThrow(NotFoundError);
    await expect(async () => await deletePractice(db, bob, p.id)).rejects.toThrow(NotFoundError);
    expect(await listPractices(db, bob)).toEqual([]);
    expect(
      await updatePractice(
        db,
        alice,
        p.id,
        { problemName: "News feed", date: today, selfRating: 4 },
        today,
      ),
    ).toMatchObject({ problemName: "News feed", selfRating: 4 });
    await deletePractice(db, alice, p.id);
    expect(await listPractices(db, alice)).toEqual([]);
  });
});
