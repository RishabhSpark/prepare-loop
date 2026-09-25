import { beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { openTestDb, type Db } from "../client";
import { problems } from "../schema";
import { createUser } from "../test-helpers";
import { NotFoundError, ValidationError } from "./errors";
import { createProblem } from "./problems";
import {
  createPattern,
  deletePattern,
  listPatterns,
  patternProgress,
  movePattern,
  renamePattern,
  setPatternStudyStatus,
} from "./patterns";

describe("patterns repository", () => {
  let db: Db;
  let alice: string;
  let bob: string;

  beforeEach(async () => {
    db = await openTestDb();
    alice = await createUser(db);
    bob = await createUser(db);
  });

  const names = async (userId: string) => (await listPatterns(db, userId)).map((p) => p.name);

  it("appends new patterns in order, trimming names", async () => {
    await createPattern(db, alice, "  Two Pointers ");
    await createPattern(db, alice, "Sliding Window");
    expect(await names(alice)).toEqual(["Two Pointers", "Sliding Window"]);
    expect((await listPatterns(db, alice))[0]).toMatchObject({
      studyStatus: "not_started",
      problemCount: 0,
    });
  });

  it("rejects blank names and case-insensitive duplicates per user", async () => {
    await createPattern(db, alice, "Graphs");
    await expect(async () => await createPattern(db, alice, "   ")).rejects.toThrow();
    await expect(async () => await createPattern(db, alice, "graphs")).rejects.toThrow(
      ValidationError,
    );
    await createPattern(db, bob, "Graphs"); // no clash across users
  });

  it("keeps each user's patterns private", async () => {
    const mine = await createPattern(db, alice, "DP");
    await createPattern(db, bob, "Heaps");
    expect(await names(alice)).toEqual(["DP"]);
    await expect(async () => await renamePattern(db, bob, mine.id, "Stolen")).rejects.toThrow(
      NotFoundError,
    );
    await expect(async () => await deletePattern(db, bob, mine.id)).rejects.toThrow(NotFoundError);
    await expect(async () => await movePattern(db, bob, mine.id, 1)).rejects.toThrow(NotFoundError);
    expect(await names(alice)).toEqual(["DP"]);
  });

  it("renames and changes study status", async () => {
    const p = await createPattern(db, alice, "BFS");
    await renamePattern(db, alice, p.id, "Breadth-first search");
    await setPatternStudyStatus(db, alice, p.id, "studying");
    expect((await listPatterns(db, alice))[0]).toMatchObject({
      name: "Breadth-first search",
      studyStatus: "studying",
    });
  });

  it("moves patterns up and down, clamping at the ends", async () => {
    const a = await createPattern(db, alice, "A");
    await createPattern(db, alice, "B");
    const c = await createPattern(db, alice, "C");
    await movePattern(db, alice, c.id, -1);
    expect(await names(alice)).toEqual(["A", "C", "B"]);
    await movePattern(db, alice, a.id, -1);
    expect(await names(alice)).toEqual(["A", "C", "B"]);
    await movePattern(db, alice, a.id, 5);
    expect(await names(alice)).toEqual(["C", "B", "A"]);
  });

  it("deletes a pattern and places new ones after the rest", async () => {
    const a = await createPattern(db, alice, "A");
    await createPattern(db, alice, "B");
    await deletePattern(db, alice, a.id);
    await createPattern(db, alice, "C");
    expect(await names(alice)).toEqual(["B", "C"]);
  });

  it("counts solved and total problems per pattern", async () => {
    const tp = await createPattern(db, alice, "Two Pointers");
    const dp = await createPattern(db, alice, "DP");
    const a = await createProblem(db, alice, {
      title: "A",
      url: "",
      difficulty: "easy",
      patternIds: [tp.id],
    });
    await createProblem(db, alice, {
      title: "B",
      url: "",
      difficulty: "easy",
      patternIds: [tp.id, dp.id],
    });
    await db.update(problems).set({ status: "revising" }).where(eq(problems.id, a.id));
    await createProblem(db, bob, { title: "Bob's", url: "", difficulty: "easy" });
    const progress = await patternProgress(db, alice);
    expect(progress.get(tp.id)).toEqual({ total: 2, completed: 1 });
    expect(progress.get(dp.id)).toEqual({ total: 1, completed: 0 });
    expect(await patternProgress(db, bob)).toEqual(new Map());
  });
});
