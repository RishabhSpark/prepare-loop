import { beforeEach, describe, expect, it } from "vitest";
import { withDefaultTunables, type UserSettings } from "@/core/settings";
import { openTestDb, type Db } from "../client";
import { createUser } from "../test-helpers";
import { logAttempt } from "./attempts";
import { NotFoundError } from "./errors";
import { addListItem, createList, followList, unfollowList } from "./lists";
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

  beforeEach(async () => {
    db = await openTestDb();
    alice = await createUser(db);
    bob = await createUser(db);
    // Recent system design work so the plans below don't include it.
    await createPractice(db, alice, { problemName: "Chat", date: today, selfRating: 3 }, today);
  });

  const add = async (title: string, extra: Record<string, unknown> = {}) =>
    await createProblem(db, alice, { title, url: "", difficulty: "easy", ...extra });
  const titles = (items: { title: string }[]) => items.map((i) => i.title);

  it("creates today's plan once and returns the saved one afterwards", async () => {
    await add("A");
    await add("B");
    const plan = await getOrCreatePlan(db, alice, settings, today);
    expect(plan.budgetMinutes).toBe(90);
    expect(titles(plan.items)).toEqual(["New problem: A", "New problem: B"]);

    await add("C"); // new data doesn't reshuffle an existing plan
    expect(titles((await getOrCreatePlan(db, alice, settings, today)).items)).toEqual(
      titles(plan.items),
    );
    expect(await getPlan(db, bob, today)).toBeNull();
  });

  it("marks tasks done with actual minutes, skipped, or pending again", async () => {
    await add("A");
    const [item] = (await getOrCreatePlan(db, alice, settings, today)).items;
    expect(await setPlanItemStatus(db, alice, item!.id, "done", 33)).toMatchObject({
      status: "done",
      actualMinutes: 33,
    });
    expect(await setPlanItemStatus(db, alice, item!.id, "pending")).toMatchObject({
      status: "pending",
      actualMinutes: null,
      completedAt: null,
    });
    expect((await setPlanItemStatus(db, alice, item!.id, "skipped")).status).toBe("skipped");
    await expect(async () => await setPlanItemStatus(db, bob, item!.id, "done")).rejects.toThrow(
      NotFoundError,
    );
    await expect(
      async () => await setPlanItemStatus(db, alice, item!.id, "done", -1),
    ).rejects.toThrow();
  });

  it("regenerates pending tasks, keeping done and skipped ones", async () => {
    await add("A");
    await add("B");
    await add("C");
    const plan = await getOrCreatePlan(db, alice, settings, today);
    await setPlanItemStatus(db, alice, plan.items[0]!.id, "done");
    await setPlanItemStatus(db, alice, plan.items[1]!.id, "skipped");
    const again = await regeneratePlan(db, alice, settings, today);
    expect(again.items.map((i) => [i.title, i.status])).toEqual([
      ["New problem: A", "done"],
      ["New problem: B", "skipped"],
      ["New problem: C", "pending"],
    ]);
  });

  it("keeps the plan in priority order after regenerating", async () => {
    const a = await add("A");
    await getOrCreatePlan(db, alice, settings, today);
    const [newTask] = (await getPlan(db, alice, today))!.items;
    await setPlanItemStatus(db, alice, newTask!.id, "done");
    // A revision becomes due; regenerating puts it (priority 2) before the done new problem.
    await logAttempt(
      db,
      alice,
      a.id,
      { date: "2026-09-20", result: "failed" },
      { today, config: settings },
    );
    const plan = await regeneratePlan(db, alice, settings, today);
    expect(plan.items.map((i) => [i.kind, i.status])).toEqual([
      ["revision", "pending"],
      ["new_problem", "done"],
    ]);
  });

  it("regenerates with an overridden budget", async () => {
    await add("A");
    await add("B");
    await getOrCreatePlan(db, alice, settings, today);
    const small = await regeneratePlan(db, alice, settings, today, { budgetMinutes: 20 });
    expect(small.budgetMinutes).toBe(20);
    expect(titles(small.items)).toEqual(["New problem: A"]);
    await expect(
      async () => await regeneratePlan(db, alice, settings, today, { budgetMinutes: -5 }),
    ).rejects.toThrow();
  });

  it("carries unfinished tasks from the previous plan", async () => {
    const a = await add("A");
    await add("B");
    await getOrCreatePlan(db, alice, settings, "2026-09-23");
    // Nothing done yesterday: both carry over and are marked as carried.
    const plan = await getOrCreatePlan(db, alice, settings, today);
    expect(plan.items.map((i) => [i.refId, i.carriedOver])).toEqual([
      [a.id, true],
      [expect.any(String), true],
    ]);
  });

  it("completes the matching task when the action is logged", async () => {
    const a = await add("A");
    await add("B");
    await getOrCreatePlan(db, alice, settings, today);
    await logAttempt(
      db,
      alice,
      a.id,
      { date: today, result: "clean", minutes: 12 },
      { today, config: settings },
    );
    await completeMatchingTasks(db, alice, today, ["new_problem", "revision"], a.id, 12);
    const items = (await getPlan(db, alice, today))!.items;
    expect(items.map((i) => [i.refId === a.id, i.status, i.actualMinutes])).toEqual([
      [true, "done", 12],
      [false, "pending", null],
    ]);
    expect(await activeDates(db, alice)).toEqual([today]);
    expect(await activeDates(db, bob)).toEqual([]);
  });

  it("moves a pattern to 'studying' when its study task is done", async () => {
    const tp = await createPattern(db, alice, "Two Pointers");
    await add("A", { patternIds: [tp.id] });
    const plan = await regeneratePlan(db, alice, settings, today, { budgetMinutes: 200 });
    expect(plan.items[0]?.kind).toBe("pattern_study");
    await setPlanItemStatus(db, alice, plan.items[0]!.id, "done");
    expect((await listPatterns(db, alice))[0]?.studyStatus).toBe("studying");
  });

  it("lists items across dates", async () => {
    await add("A");
    await getOrCreatePlan(db, alice, settings, "2026-09-22");
    await getOrCreatePlan(db, alice, settings, today);
    expect((await listPlanItems(db, alice, "2026-09-22", "2026-09-23")).map((i) => i.date)).toEqual(
      ["2026-09-22"],
    );
    expect(await listPlanItems(db, alice, "2026-09-01", "2026-09-30")).toHaveLength(2);
    expect(await listPlanItems(db, bob, "2026-09-01", "2026-09-30")).toEqual([]);
  });

  it("picks new problems from followed lists in list order", async () => {
    await add("A");
    await add("B");
    await add("C");
    const list = await createList(db, bob, { title: "Bob's", visibility: "public" });
    for (const title of ["C", "Not mine", "B"])
      await addListItem(db, bob, list.id, { title, url: "", difficulty: "easy" });
    await followList(db, alice, list.id);
    const plan = await getOrCreatePlan(db, alice, settings, today);
    // "Not mine" joined the bank on follow, as the list's second question.
    expect(titles(plan.items)).toEqual(["New problem: C", "New problem: Not mine"]);
  });

  it("stops picking an unfollowed list's problems, but keeps my own", async () => {
    const list = await createList(db, bob, { title: "Bob's", visibility: "public" });
    for (const title of ["X", "Y"])
      await addListItem(db, bob, list.id, { title, url: "", difficulty: "easy" });
    await followList(db, alice, list.id);
    await add("A");
    await unfollowList(db, alice, list.id);
    const plan = await getOrCreatePlan(db, alice, settings, today);
    expect(titles(plan.items)).toEqual(["New problem: A"]);
  });
});
