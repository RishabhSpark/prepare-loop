import { beforeEach, describe, expect, it } from "vitest";
import { openTestDb, type Db } from "../client";
import { createUser } from "../test-helpers";
import { NotFoundError, ValidationError } from "./errors";
import {
  createPattern,
  deletePattern,
  listPatterns,
  movePattern,
  renamePattern,
  setPatternStudyStatus,
} from "./patterns";

describe("patterns repository", () => {
  let db: Db;
  let alice: string;
  let bob: string;

  beforeEach(() => {
    db = openTestDb();
    alice = createUser(db);
    bob = createUser(db);
  });

  const names = (userId: string) => listPatterns(db, userId).map((p) => p.name);

  it("appends new patterns in order, trimming names", () => {
    createPattern(db, alice, "  Two Pointers ");
    createPattern(db, alice, "Sliding Window");
    expect(names(alice)).toEqual(["Two Pointers", "Sliding Window"]);
    expect(listPatterns(db, alice)[0]).toMatchObject({
      studyStatus: "not_started",
      problemCount: 0,
    });
  });

  it("rejects blank names and case-insensitive duplicates per user", () => {
    createPattern(db, alice, "Graphs");
    expect(() => createPattern(db, alice, "   ")).toThrow();
    expect(() => createPattern(db, alice, "graphs")).toThrow(ValidationError);
    expect(() => createPattern(db, bob, "Graphs")).not.toThrow();
  });

  it("keeps each user's patterns private", () => {
    const mine = createPattern(db, alice, "DP");
    createPattern(db, bob, "Heaps");
    expect(names(alice)).toEqual(["DP"]);
    expect(() => renamePattern(db, bob, mine.id, "Stolen")).toThrow(NotFoundError);
    expect(() => deletePattern(db, bob, mine.id)).toThrow(NotFoundError);
    expect(() => movePattern(db, bob, mine.id, 1)).toThrow(NotFoundError);
    expect(names(alice)).toEqual(["DP"]);
  });

  it("renames and changes study status", () => {
    const p = createPattern(db, alice, "BFS");
    renamePattern(db, alice, p.id, "Breadth-first search");
    setPatternStudyStatus(db, alice, p.id, "studying");
    expect(listPatterns(db, alice)[0]).toMatchObject({
      name: "Breadth-first search",
      studyStatus: "studying",
    });
  });

  it("moves patterns up and down, clamping at the ends", () => {
    const a = createPattern(db, alice, "A");
    createPattern(db, alice, "B");
    const c = createPattern(db, alice, "C");
    movePattern(db, alice, c.id, -1);
    expect(names(alice)).toEqual(["A", "C", "B"]);
    movePattern(db, alice, a.id, -1);
    expect(names(alice)).toEqual(["A", "C", "B"]);
    movePattern(db, alice, a.id, 5);
    expect(names(alice)).toEqual(["C", "B", "A"]);
  });

  it("deletes a pattern and places new ones after the rest", () => {
    const a = createPattern(db, alice, "A");
    createPattern(db, alice, "B");
    deletePattern(db, alice, a.id);
    createPattern(db, alice, "C");
    expect(names(alice)).toEqual(["B", "C"]);
  });
});
