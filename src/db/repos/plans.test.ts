import { beforeEach, describe, expect, it } from "vitest";
import { withDefaultTunables, type UserSettings } from "@/core/settings";
import { openTestDb, type Db } from "../client";
import { createUser } from "../test-helpers";
import { logAttempt } from "./attempts";
import { NotFoundError } from "./errors";
import { createPattern, listPatterns } from "./patterns";
import {
  activeDates,
  completeMatchingTasks,
  getOrCreatePlan,
  getPlan,
  listPlanItems,
  regeneratePlan,
  setPlanItemStatus,
} from "./plans";
import { createProblem } from "./problems";
import { createPractice } from "./sd-practices";

const today = "2026-09-24"; // Thursday
const settings: UserSettings = withDefaultTunables({
  timeZone: "UTC",
  targetDate: null,
  minutesByWeekday: [0, 90, 90, 90, 90, 90, 0],
  dailyNewProblemGoal: 2,
});

describe("plans repository", () => {
  let db: Db;
  let alice: string;
  let bob: string;

  beforeEach(() => {
    db = openTestDb();
    alice = createUser(db);
    bob = createUser(db);
    // Recent system design work so the plans below don't include it.
    createPractice(db, alice, { problemName: "Chat", date: today, selfRating: 3 }, today);
  });

  const add = (title: string, extra: Record<string, unknown> = {}) =>
    createProblem(db, alice, { title, url: "", difficulty: "easy", ...extra });
  const titles = (items: { title: string }[]) => items.map((i) => i.title);

  it("creates today's plan once and returns the saved one afterwards", () => {
    add("A");
    add("B");
    const plan = getOrCreatePlan(db, alice, settings, today);
    expect(plan.budgetMinutes).toBe(90);
    expect(titles(plan.items)).toEqual(["New problem: A", "New problem: B"]);

    add("C"); // new data doesn't reshuffle an existing plan
    expect(titles(getOrCreatePlan(db, alice, settings, today).items)).toEqual(titles(plan.items));
    expect(getPlan(db, bob, today)).toBeNull();
  });

  it("marks tasks done with actual minutes, skipped, or pending again", () => {
    add("A");
    const [item] = getOrCreatePlan(db, alice, settings, today).items;
    expect(setPlanItemStatus(db, alice, item!.id, "done", 33)).toMatchObject({
      status: "done",
      actualMinutes: 33,
    });
    expect(setPlanItemStatus(db, alice, item!.id, "pending")).toMatchObject({
      status: "pending",
      actualMinutes: null,
      completedAt: null,
    });
    expect(setPlanItemStatus(db, alice, item!.id, "skipped").status).toBe("skipped");
    expect(() => setPlanItemStatus(db, bob, item!.id, "done")).toThrow(NotFoundError);
    expect(() => setPlanItemStatus(db, alice, item!.id, "done", -1)).toThrow();
  });

  it("regenerates pending tasks, keeping done and skipped ones", () => {
    add("A");
    add("B");
    add("C");
    const plan = getOrCreatePlan(db, alice, settings, today);
    setPlanItemStatus(db, alice, plan.items[0]!.id, "done");
    setPlanItemStatus(db, alice, plan.items[1]!.id, "skipped");
    const again = regeneratePlan(db, alice, settings, today);
    expect(again.items.map((i) => [i.title, i.status])).toEqual([
      ["New problem: A", "done"],
      ["New problem: B", "skipped"],
      ["New problem: C", "pending"],
    ]);
  });

  it("keeps the plan in priority order after regenerating", () => {
    const a = add("A");
    getOrCreatePlan(db, alice, settings, today);
    const [newTask] = getPlan(db, alice, today)!.items;
    setPlanItemStatus(db, alice, newTask!.id, "done");
    // A revision becomes due; regenerating puts it (priority 2) before the done new problem.
    logAttempt(
      db,
      alice,
      a.id,
      { date: "2026-09-20", result: "failed" },
      { today, config: settings },
    );
    const plan = regeneratePlan(db, alice, settings, today);
    expect(plan.items.map((i) => [i.kind, i.status])).toEqual([
      ["revision", "pending"],
      ["new_problem", "done"],
    ]);
  });

  it("regenerates with an overridden budget", () => {
    add("A");
    add("B");
    getOrCreatePlan(db, alice, settings, today);
    const small = regeneratePlan(db, alice, settings, today, { budgetMinutes: 20 });
    expect(small.budgetMinutes).toBe(20);
    expect(titles(small.items)).toEqual(["New problem: A"]);
    expect(() => regeneratePlan(db, alice, settings, today, { budgetMinutes: -5 })).toThrow();
  });

  it("carries unfinished tasks from the previous plan", () => {
    const a = add("A");
    add("B");
    getOrCreatePlan(db, alice, settings, "2026-09-23");
    // Nothing done yesterday: both carry over and are marked as carried.
    const plan = getOrCreatePlan(db, alice, settings, today);
    expect(plan.items.map((i) => [i.refId, i.carriedOver])).toEqual([
      [a.id, true],
      [expect.any(String), true],
    ]);
  });

  it("completes the matching task when the action is logged", () => {
    const a = add("A");
    add("B");
    getOrCreatePlan(db, alice, settings, today);
    logAttempt(
      db,
      alice,
      a.id,
      { date: today, result: "clean", minutes: 12 },
      { today, config: settings },
    );
    completeMatchingTasks(db, alice, today, ["new_problem", "revision"], a.id, 12);
    const items = getPlan(db, alice, today)!.items;
    expect(items.map((i) => [i.refId === a.id, i.status, i.actualMinutes])).toEqual([
      [true, "done", 12],
      [false, "pending", null],
    ]);
    expect(activeDates(db, alice)).toEqual([today]);
    expect(activeDates(db, bob)).toEqual([]);
  });

  it("moves a pattern to 'studying' when its study task is done", () => {
    const tp = createPattern(db, alice, "Two Pointers");
    add("A", { patternIds: [tp.id] });
    const plan = regeneratePlan(db, alice, settings, today, { budgetMinutes: 200 });
    expect(plan.items[0]?.kind).toBe("pattern_study");
    setPlanItemStatus(db, alice, plan.items[0]!.id, "done");
    expect(listPatterns(db, alice)[0]?.studyStatus).toBe("studying");
  });

  it("lists items across dates", () => {
    add("A");
    getOrCreatePlan(db, alice, settings, "2026-09-22");
    getOrCreatePlan(db, alice, settings, today);
    expect(listPlanItems(db, alice, "2026-09-22", "2026-09-23").map((i) => i.date)).toEqual([
      "2026-09-22",
    ]);
    expect(listPlanItems(db, alice, "2026-09-01", "2026-09-30")).toHaveLength(2);
    expect(listPlanItems(db, bob, "2026-09-01", "2026-09-30")).toEqual([]);
  });
});
