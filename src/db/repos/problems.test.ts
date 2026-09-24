import { beforeEach, describe, expect, it } from "vitest";
import { openTestDb, type Db } from "../client";
import { createUser } from "../test-helpers";
import { NotFoundError, ValidationError } from "./errors";
import { createPattern, deletePattern, listPatterns } from "./patterns";
import { DEFAULT_TUNABLES } from "@/core/settings";
import { logAttempt } from "./attempts";
import {
  countDue,
  createProblem,
  deleteProblem,
  getProblem,
  listDueProblems,
  listProblems,
  updateProblem,
} from "./problems";

describe("problems repository", () => {
  let db: Db;
  let alice: string;
  let bob: string;
  let twoPointers: string;
  let dp: string;

  beforeEach(async () => {
    db = await openTestDb();
    alice = await createUser(db);
    bob = await createUser(db);
    twoPointers = (await createPattern(db, alice, "Two Pointers")).id;
    dp = (await createPattern(db, alice, "DP")).id;
  });

  const add = async (
    userId: string,
    title: string,
    extra: Partial<Parameters<typeof createProblem>[2]> = {},
  ) => await createProblem(db, userId, { title, url: "", difficulty: "medium", ...extra });

  it("creates problems in the backlog with their patterns", async () => {
    const p = await add(alice, " Container With Most Water ", {
      url: "https://example.com/p/11",
      patternIds: [dp, twoPointers, dp],
    });
    expect(p).toMatchObject({
      title: "Container With Most Water",
      url: "https://example.com/p/11",
      status: "backlog",
      nextReviewDate: null,
      intervalStep: -1,
      consecutiveClean: 0,
    });
    // Ordered by the user's pattern order, duplicates collapsed.
    expect(p.patterns.map((x) => x.name)).toEqual(["Two Pointers", "DP"]);
    expect((await listPatterns(db, alice)).map((x) => x.problemCount)).toEqual([1, 1]);
  });

  it("validates input", async () => {
    await expect(async () => await add(alice, "  ")).rejects.toThrow();
    await expect(async () => await add(alice, "x", { url: "not a url" })).rejects.toThrow();
    await expect(
      async () => await add(alice, "x", { url: "javascript:alert(1)" }),
    ).rejects.toThrow();
    await expect(
      async () => await add(alice, "x", { difficulty: "insane" as never }),
    ).rejects.toThrow();
    expect((await add(alice, "x", { url: "  " })).url).toBeNull();
  });

  it("refuses patterns that belong to someone else", async () => {
    const bobs = (await createPattern(db, bob, "Graphs")).id;
    await expect(async () => await add(alice, "x", { patternIds: [bobs] })).rejects.toThrow(
      ValidationError,
    );
    expect(await listProblems(db, alice)).toHaveLength(0);
  });

  it("isolates users", async () => {
    const mine = await add(alice, "Mine");
    await add(bob, "Theirs");
    expect((await listProblems(db, alice)).map((p) => p.title)).toEqual(["Mine"]);
    expect(await getProblem(db, bob, mine.id)).toBeNull();
    await expect(
      async () =>
        await updateProblem(db, bob, mine.id, { title: "x", url: "", difficulty: "easy" }),
    ).rejects.toThrow(NotFoundError);
    await expect(async () => await deleteProblem(db, bob, mine.id)).rejects.toThrow(NotFoundError);
    expect((await getProblem(db, alice, mine.id))?.title).toBe("Mine");
  });

  it("updates fields and replaces patterns", async () => {
    const p = await add(alice, "Old", { patternIds: [dp] });
    const updated = await updateProblem(db, alice, p.id, {
      title: "New",
      url: "https://example.com",
      difficulty: "hard",
      patternIds: [twoPointers],
      keyIdeaNotes: "sort then squeeze",
    });
    expect(updated).toMatchObject({
      title: "New",
      difficulty: "hard",
      keyIdeaNotes: "sort then squeeze",
    });
    expect(updated.patterns.map((x) => x.id)).toEqual([twoPointers]);
  });

  it("filters by pattern, difficulty, status and title search", async () => {
    await add(alice, "Two Sum", { difficulty: "easy", patternIds: [twoPointers] });
    await add(alice, "3Sum", { difficulty: "medium", patternIds: [twoPointers] });
    await add(alice, "House Robber", { difficulty: "medium", patternIds: [dp] });
    await add(alice, "100% Done_", { difficulty: "hard" });

    const titles = async (f: Parameters<typeof listProblems>[2]) =>
      (await listProblems(db, alice, f)).map((p) => p.title).sort();

    expect(await titles({ patternId: twoPointers })).toEqual(["3Sum", "Two Sum"]);
    expect(await titles({ difficulty: "medium" })).toEqual(["3Sum", "House Robber"]);
    expect(await titles({ patternId: twoPointers, difficulty: "medium" })).toEqual(["3Sum"]);
    expect(await titles({ status: "backlog" })).toHaveLength(4);
    expect(await titles({ status: "mastered" })).toEqual([]);
    expect(await titles({ search: "sum" })).toEqual(["3Sum", "Two Sum"]);
    expect(await titles({ search: "%" })).toEqual(["100% Done_"]);
    expect(await titles({ search: "_" })).toEqual(["100% Done_"]);
  });

  it("keeps problems when a pattern is deleted, and deletes problems", async () => {
    const p = await add(alice, "Keep me", { patternIds: [dp] });
    await deletePattern(db, alice, dp);
    expect((await getProblem(db, alice, p.id))?.patterns).toEqual([]);
    await deleteProblem(db, alice, p.id);
    expect(await getProblem(db, alice, p.id)).toBeNull();
  });

  it("lists due problems in queue order with their latest attempt", async () => {
    const ctx = { today: "2026-09-24", config: DEFAULT_TUNABLES };
    const a = await add(alice, "A");
    const b = await add(alice, "B");
    const c = await add(alice, "C");
    await add(alice, "Backlog");
    await logAttempt(db, alice, a.id, { date: "2026-09-20", result: "clean" }, ctx); // due 09-23
    await logAttempt(db, alice, b.id, { date: "2026-09-18", result: "failed" }, ctx); // due 09-19
    await logAttempt(db, alice, b.id, { date: "2026-09-18", result: "hints" }, ctx); // due 09-20
    await logAttempt(db, alice, c.id, { date: "2026-09-24", result: "clean" }, ctx); // due 09-27

    const due = await listDueProblems(db, alice, "2026-09-24");
    expect(due.map((p) => [p.title, p.nextReviewDate, p.lastResult])).toEqual([
      ["B", "2026-09-20", "hints"],
      ["A", "2026-09-23", "clean"],
    ]);
    expect(await countDue(db, alice, "2026-09-24")).toBe(2);
    expect(await countDue(db, alice, "2026-09-27")).toBe(3);
    expect(await countDue(db, bob, "2026-09-27")).toBe(0);
    expect(
      (await listProblems(db, alice, { dueOn: "2026-09-24" })).map((p) => p.title).sort(),
    ).toEqual(["A", "B"]);
  });
});
