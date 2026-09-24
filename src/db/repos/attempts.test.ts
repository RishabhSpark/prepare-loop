import { beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_TUNABLES } from "@/core/settings";
import { openTestDb, type Db } from "../client";
import { createUser } from "../test-helpers";
import {
  deleteAttempt,
  listAttempts,
  logAttempt,
  unmasterProblem,
  updateAttempt,
  type AttemptInput,
  type ScheduleContext,
} from "./attempts";
import { NotFoundError, ValidationError } from "./errors";
import { createProblem, getProblem } from "./problems";

const ctx: ScheduleContext = { today: "2026-12-31", config: DEFAULT_TUNABLES };

describe("attempts repository", () => {
  let db: Db;
  let alice: string;
  let bob: string;
  let problemId: string;

  beforeEach(() => {
    db = openTestDb();
    alice = createUser(db);
    bob = createUser(db);
    problemId = createProblem(db, alice, { title: "Two Sum", url: "", difficulty: "easy" }).id;
  });

  const log = (date: string, result: AttemptInput["result"], c = ctx) =>
    logAttempt(db, alice, problemId, { date, result }, c);
  const problem = () => getProblem(db, alice, problemId)!;

  it("logs an attempt and schedules the next review", () => {
    const a = logAttempt(
      db,
      alice,
      problemId,
      { date: "2026-09-01", result: "clean", minutes: 18, notes: "hash map" },
      ctx,
    );
    expect(a).toMatchObject({
      date: "2026-09-01",
      result: "clean",
      minutes: 18,
      notes: "hash map",
    });
    expect(problem()).toMatchObject({
      status: "revising",
      nextReviewDate: "2026-09-04",
      intervalStep: 0,
      consecutiveClean: 1,
    });
  });

  it("validates input", () => {
    expect(() => log("2027-01-01", "clean")).toThrow(/future/);
    expect(() => log("2026-02-30", "clean")).toThrow();
    expect(() => log("2026-09-01", "meh" as never)).toThrow();
    expect(() =>
      logAttempt(db, alice, problemId, { date: "2026-09-01", result: "clean", minutes: 2.5 }, ctx),
    ).toThrow();
    expect(listAttempts(db, alice, problemId)).toHaveLength(0);
    expect(problem().status).toBe("backlog");
  });

  it("applies later attempts on top of the current schedule", () => {
    log("2026-09-01", "clean");
    log("2026-09-04", "clean");
    expect(problem()).toMatchObject({ intervalStep: 1, nextReviewDate: "2026-09-11" });
  });

  it("keeps the current review date when the ladder changes, applying it from the next attempt", () => {
    log("2026-09-01", "clean");
    const newLadder = { ...ctx, config: { ...DEFAULT_TUNABLES, revisionLadder: [1, 2] } };
    expect(problem().nextReviewDate).toBe("2026-09-04");
    log("2026-09-04", "clean", newLadder);
    expect(problem()).toMatchObject({ intervalStep: 1, nextReviewDate: "2026-09-06" });
  });

  it("replays history for a back-dated attempt", () => {
    log("2026-09-01", "clean");
    log("2026-09-10", "clean");
    log("2026-09-05", "failed"); // back-dated: fail between the two clean solves
    // Replay: clean(09-01) → fail(09-05) resets → clean(09-10) is step 0 again.
    expect(problem()).toMatchObject({
      intervalStep: 0,
      consecutiveClean: 1,
      nextReviewDate: "2026-09-13",
    });
  });

  it("recomputes after editing and deleting attempts", () => {
    const first = log("2026-09-01", "failed");
    log("2026-09-02", "clean");
    expect(problem()).toMatchObject({ intervalStep: 0, nextReviewDate: "2026-09-05" });

    updateAttempt(db, alice, first.id, { date: "2026-09-01", result: "clean" }, ctx);
    expect(problem()).toMatchObject({ intervalStep: 1, nextReviewDate: "2026-09-09" });

    deleteAttempt(db, alice, first.id, ctx);
    expect(problem()).toMatchObject({ intervalStep: 0, nextReviewDate: "2026-09-05" });

    const [last] = listAttempts(db, alice, problemId);
    deleteAttempt(db, alice, last!.id, ctx);
    expect(problem()).toMatchObject({ status: "backlog", nextReviewDate: null, intervalStep: -1 });
  });

  it("orders same-day attempts by when they were logged", () => {
    log("2026-09-01", "failed");
    log("2026-09-01", "clean");
    expect(problem()).toMatchObject({
      status: "revising",
      intervalStep: -1,
      nextReviewDate: "2026-09-02",
    });
    const [latest, earliest] = listAttempts(db, alice, problemId);
    expect([latest!.result, earliest!.result]).toEqual(["clean", "failed"]);
    // A replay (triggered by an edit) reaches the same result.
    updateAttempt(
      db,
      alice,
      latest!.id,
      { date: "2026-09-01", result: "clean", notes: "edited" },
      ctx,
    );
    expect(problem()).toMatchObject({ intervalStep: -1, nextReviewDate: "2026-09-02" });
  });

  it("masters, un-masters and keeps the un-master through replays", () => {
    for (const d of ["2026-09-01", "2026-09-04", "2026-09-11", "2026-09-25"]) log(d, "clean");
    expect(problem()).toMatchObject({ status: "mastered", nextReviewDate: "2026-10-25" });

    unmasterProblem(db, alice, problemId, "2026-10-01");
    expect(problem()).toMatchObject({
      status: "revising",
      nextReviewDate: "2026-10-01",
      consecutiveClean: 0,
    });
    expect(() => unmasterProblem(db, alice, problemId, "2026-10-01")).toThrow(ValidationError);

    const [latest] = listAttempts(db, alice, problemId);
    updateAttempt(db, alice, latest!.id, { date: "2026-09-25", result: "clean", minutes: 10 }, ctx);
    expect(problem()).toMatchObject({ status: "revising", nextReviewDate: "2026-10-01" });
  });

  it("keeps attempts private", () => {
    const a = log("2026-09-01", "clean");
    expect(listAttempts(db, bob, problemId)).toEqual([]);
    expect(() =>
      logAttempt(db, bob, problemId, { date: "2026-09-02", result: "failed" }, ctx),
    ).toThrow(NotFoundError);
    expect(() =>
      updateAttempt(db, bob, a.id, { date: "2026-09-01", result: "failed" }, ctx),
    ).toThrow(NotFoundError);
    expect(() => deleteAttempt(db, bob, a.id, ctx)).toThrow(NotFoundError);
    expect(() => unmasterProblem(db, bob, problemId, "2026-10-01")).toThrow(NotFoundError);
    expect(listAttempts(db, alice, problemId)).toHaveLength(1);
  });
});
