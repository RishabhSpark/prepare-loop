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

  beforeEach(() => {
    db = openTestDb();
    alice = createUser(db);
    bob = createUser(db);
  });

  it("logs sessions newest first", () => {
    createPractice(
      db,
      alice,
      { problemName: "URL shortener", date: "2026-09-20", selfRating: 3 },
      today,
    );
    createPractice(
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
    expect(listPractices(db, alice).map((p) => [p.problemName, p.date, p.missed])).toEqual([
      ["Rate limiter", "2026-09-22", "token bucket vs sliding log"],
      ["URL shortener", "2026-09-20", ""],
    ]);
  });

  it("validates input", () => {
    const ok = { problemName: "Chat", date: today, selfRating: 3 };
    expect(() => createPractice(db, alice, { ...ok, problemName: " " }, today)).toThrow();
    expect(() => createPractice(db, alice, { ...ok, date: "2026-09-25" }, today)).toThrow(/future/);
    expect(() => createPractice(db, alice, { ...ok, selfRating: 7 }, today)).toThrow();
  });

  it("updates, deletes and keeps users apart", () => {
    const p = createPractice(db, alice, { problemName: "Feed", date: today, selfRating: 2 }, today);
    expect(() =>
      updatePractice(db, bob, p.id, { problemName: "x", date: today, selfRating: 1 }, today),
    ).toThrow(NotFoundError);
    expect(() => deletePractice(db, bob, p.id)).toThrow(NotFoundError);
    expect(listPractices(db, bob)).toEqual([]);
    expect(
      updatePractice(
        db,
        alice,
        p.id,
        { problemName: "News feed", date: today, selfRating: 4 },
        today,
      ),
    ).toMatchObject({ problemName: "News feed", selfRating: 4 });
    deletePractice(db, alice, p.id);
    expect(listPractices(db, alice)).toEqual([]);
  });
});
