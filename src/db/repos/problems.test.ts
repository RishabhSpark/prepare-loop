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

  beforeEach(() => {
    db = openTestDb();
    alice = createUser(db);
    bob = createUser(db);
    twoPointers = createPattern(db, alice, "Two Pointers").id;
    dp = createPattern(db, alice, "DP").id;
  });

  const add = (
    userId: string,
    title: string,
    extra: Partial<Parameters<typeof createProblem>[2]> = {},
  ) => createProblem(db, userId, { title, url: "", difficulty: "medium", ...extra });

  it("creates problems in the backlog with their patterns", () => {
    const p = add(alice, " Container With Most Water ", {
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
    expect(listPatterns(db, alice).map((x) => x.problemCount)).toEqual([1, 1]);
  });

  it("validates input", () => {
    expect(() => add(alice, "  ")).toThrow();
    expect(() => add(alice, "x", { url: "not a url" })).toThrow();
    expect(() => add(alice, "x", { url: "javascript:alert(1)" })).toThrow();
    expect(() => add(alice, "x", { difficulty: "insane" as never })).toThrow();
    expect(add(alice, "x", { url: "  " }).url).toBeNull();
  });

  it("refuses patterns that belong to someone else", () => {
    const bobs = createPattern(db, bob, "Graphs").id;
    expect(() => add(alice, "x", { patternIds: [bobs] })).toThrow(ValidationError);
    expect(listProblems(db, alice)).toHaveLength(0);
  });

  it("isolates users", () => {
    const mine = add(alice, "Mine");
    add(bob, "Theirs");
    expect(listProblems(db, alice).map((p) => p.title)).toEqual(["Mine"]);
    expect(getProblem(db, bob, mine.id)).toBeNull();
    expect(() =>
      updateProblem(db, bob, mine.id, { title: "x", url: "", difficulty: "easy" }),
    ).toThrow(NotFoundError);
    expect(() => deleteProblem(db, bob, mine.id)).toThrow(NotFoundError);
    expect(getProblem(db, alice, mine.id)?.title).toBe("Mine");
  });

  it("updates fields and replaces patterns", () => {
    const p = add(alice, "Old", { patternIds: [dp] });
    const updated = updateProblem(db, alice, p.id, {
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

  it("filters by pattern, difficulty, status and title search", () => {
    add(alice, "Two Sum", { difficulty: "easy", patternIds: [twoPointers] });
    add(alice, "3Sum", { difficulty: "medium", patternIds: [twoPointers] });
    add(alice, "House Robber", { difficulty: "medium", patternIds: [dp] });
    add(alice, "100% Done_", { difficulty: "hard" });

    const titles = (f: Parameters<typeof listProblems>[2]) =>
      listProblems(db, alice, f)
        .map((p) => p.title)
        .sort();

    expect(titles({ patternId: twoPointers })).toEqual(["3Sum", "Two Sum"]);
    expect(titles({ difficulty: "medium" })).toEqual(["3Sum", "House Robber"]);
    expect(titles({ patternId: twoPointers, difficulty: "medium" })).toEqual(["3Sum"]);
    expect(titles({ status: "backlog" })).toHaveLength(4);
    expect(titles({ status: "mastered" })).toEqual([]);
    expect(titles({ search: "sum" })).toEqual(["3Sum", "Two Sum"]);
    expect(titles({ search: "%" })).toEqual(["100% Done_"]);
    expect(titles({ search: "_" })).toEqual(["100% Done_"]);
  });

  it("keeps problems when a pattern is deleted, and deletes problems", () => {
    const p = add(alice, "Keep me", { patternIds: [dp] });
    deletePattern(db, alice, dp);
    expect(getProblem(db, alice, p.id)?.patterns).toEqual([]);
    deleteProblem(db, alice, p.id);
    expect(getProblem(db, alice, p.id)).toBeNull();
  });

  it("lists due problems in queue order with their latest attempt", () => {
    const ctx = { today: "2026-09-24", config: DEFAULT_TUNABLES };
    const a = add(alice, "A");
    const b = add(alice, "B");
    const c = add(alice, "C");
    add(alice, "Backlog");
    logAttempt(db, alice, a.id, { date: "2026-09-20", result: "clean" }, ctx); // due 09-23
    logAttempt(db, alice, b.id, { date: "2026-09-18", result: "failed" }, ctx); // due 09-19
    logAttempt(db, alice, b.id, { date: "2026-09-18", result: "hints" }, ctx); // due 09-20
    logAttempt(db, alice, c.id, { date: "2026-09-24", result: "clean" }, ctx); // due 09-27

    const due = listDueProblems(db, alice, "2026-09-24");
    expect(due.map((p) => [p.title, p.nextReviewDate, p.lastResult])).toEqual([
      ["B", "2026-09-20", "hints"],
      ["A", "2026-09-23", "clean"],
    ]);
    expect(countDue(db, alice, "2026-09-24")).toBe(2);
    expect(countDue(db, alice, "2026-09-27")).toBe(3);
    expect(countDue(db, bob, "2026-09-27")).toBe(0);
    expect(
      listProblems(db, alice, { dueOn: "2026-09-24" })
        .map((p) => p.title)
        .sort(),
    ).toEqual(["A", "B"]);
  });
});
