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

  beforeEach(async () => {
    db = await openTestDb();
    alice = await createUser(db);
    bob = await createUser(db);
    problemId = (await createProblem(db, alice, { title: "Two Sum", url: "", difficulty: "easy" }))
      .id;
  });

  const log = async (date: string, result: AttemptInput["result"], c = ctx) =>
    await logAttempt(db, alice, problemId, { date, result }, c);
  const problem = async () => (await getProblem(db, alice, problemId))!;

  it("logs an attempt and schedules the next review", async () => {
    const a = await logAttempt(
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
    expect(await problem()).toMatchObject({
      status: "revising",
      nextReviewDate: "2026-09-04",
      intervalStep: 0,
      consecutiveClean: 1,
    });
  });

  it("validates input", async () => {
    await expect(async () => await log("2027-01-01", "clean")).rejects.toThrow(/future/);
    await expect(async () => await log("2026-02-30", "clean")).rejects.toThrow();
    await expect(async () => await log("2026-09-01", "meh" as never)).rejects.toThrow();
    await expect(
      async () =>
        await logAttempt(
          db,
          alice,
          problemId,
          { date: "2026-09-01", result: "clean", minutes: 2.5 },
          ctx,
        ),
    ).rejects.toThrow();
    expect(await listAttempts(db, alice, problemId)).toHaveLength(0);
    expect((await problem()).status).toBe("backlog");
  });

  it("applies later attempts on top of the current schedule", async () => {
    await log("2026-09-01", "clean");
    await log("2026-09-04", "clean");
    expect(await problem()).toMatchObject({ intervalStep: 1, nextReviewDate: "2026-09-11" });
  });

  it("keeps the current review date when the ladder changes, applying it from the next attempt", async () => {
    await log("2026-09-01", "clean");
    const newLadder = { ...ctx, config: { ...DEFAULT_TUNABLES, revisionLadder: [1, 2] } };
    expect((await problem()).nextReviewDate).toBe("2026-09-04");
    await log("2026-09-04", "clean", newLadder);
    expect(await problem()).toMatchObject({ intervalStep: 1, nextReviewDate: "2026-09-06" });
  });

  it("replays history for a back-dated attempt", async () => {
    await log("2026-09-01", "clean");
    await log("2026-09-10", "clean");
    await log("2026-09-05", "failed"); // back-dated: fail between the two clean solves
    // Replay: clean(09-01) → fail(09-05) resets → clean(09-10) is step 0 again.
    expect(await problem()).toMatchObject({
      intervalStep: 0,
      consecutiveClean: 1,
      nextReviewDate: "2026-09-13",
    });
  });

  it("recomputes after editing and deleting attempts", async () => {
    const first = await log("2026-09-01", "failed");
    await log("2026-09-02", "clean");
    expect(await problem()).toMatchObject({ intervalStep: 0, nextReviewDate: "2026-09-05" });

    await updateAttempt(db, alice, first.id, { date: "2026-09-01", result: "clean" }, ctx);
    expect(await problem()).toMatchObject({ intervalStep: 1, nextReviewDate: "2026-09-09" });

    await deleteAttempt(db, alice, first.id, ctx);
    expect(await problem()).toMatchObject({ intervalStep: 0, nextReviewDate: "2026-09-05" });

    const [last] = await listAttempts(db, alice, problemId);
    await deleteAttempt(db, alice, last!.id, ctx);
    expect(await problem()).toMatchObject({
      status: "backlog",
      nextReviewDate: null,
      intervalStep: -1,
    });
  });

  it("orders same-day attempts by when they were logged", async () => {
    await log("2026-09-01", "failed");
    await log("2026-09-01", "clean");
    expect(await problem()).toMatchObject({
      status: "revising",
      intervalStep: -1,
      nextReviewDate: "2026-09-02",
    });
    const [latest, earliest] = await listAttempts(db, alice, problemId);
    expect([latest!.result, earliest!.result]).toEqual(["clean", "failed"]);
    // A replay (triggered by an edit) reaches the same result.
    await updateAttempt(
      db,
      alice,
      latest!.id,
      { date: "2026-09-01", result: "clean", notes: "edited" },
      ctx,
    );
    expect(await problem()).toMatchObject({ intervalStep: -1, nextReviewDate: "2026-09-02" });
  });

  it("masters, un-masters and keeps the un-master through replays", async () => {
    for (const d of ["2026-09-01", "2026-09-04", "2026-09-11", "2026-09-25"]) await log(d, "clean");
    expect(await problem()).toMatchObject({ status: "mastered", nextReviewDate: "2026-10-25" });

    await unmasterProblem(db, alice, problemId, "2026-10-01");
    expect(await problem()).toMatchObject({
      status: "revising",
      nextReviewDate: "2026-10-01",
      consecutiveClean: 0,
    });
    await expect(
      async () => await unmasterProblem(db, alice, problemId, "2026-10-01"),
    ).rejects.toThrow(ValidationError);

    const [latest] = await listAttempts(db, alice, problemId);
    await updateAttempt(
      db,
      alice,
      latest!.id,
      { date: "2026-09-25", result: "clean", minutes: 10 },
      ctx,
    );
    expect(await problem()).toMatchObject({ status: "revising", nextReviewDate: "2026-10-01" });
  });

  it("keeps attempts private", async () => {
    const a = await log("2026-09-01", "clean");
    expect(await listAttempts(db, bob, problemId)).toEqual([]);
    await expect(
      async () =>
        await logAttempt(db, bob, problemId, { date: "2026-09-02", result: "failed" }, ctx),
    ).rejects.toThrow(NotFoundError);
    await expect(
      async () => await updateAttempt(db, bob, a.id, { date: "2026-09-01", result: "failed" }, ctx),
    ).rejects.toThrow(NotFoundError);
    await expect(async () => await deleteAttempt(db, bob, a.id, ctx)).rejects.toThrow(
      NotFoundError,
    );
    await expect(
      async () => await unmasterProblem(db, bob, problemId, "2026-10-01"),
    ).rejects.toThrow(NotFoundError);
    expect(await listAttempts(db, alice, problemId)).toHaveLength(1);
  });
});
