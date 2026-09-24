import { describe, expect, it } from "vitest";
import { addDays } from "./dates";
import type { AttemptResult } from "./domain";
import {
  INITIAL_SCHEDULE,
  applyAttempt,
  daysOverdue,
  dueQueue,
  isDue,
  replaySchedule,
  unmaster,
  type HistoryEvent,
  type ScheduleState,
  type SchedulingConfig,
} from "./scheduling";

const config: SchedulingConfig = {
  revisionLadder: [3, 7, 14, 30],
  hintsIntervalDays: 2,
  failedIntervalDays: 1,
  masteryCleanStreak: 2,
  masteryMinIntervalDays: 14,
  masteredMaintenanceDays: 30,
};

const D0 = "2026-09-01";

/** Applies attempts given as [dayOffsetFromD0, result]. */
function run(
  attempts: [number, AttemptResult][],
  cfg: SchedulingConfig = config,
  from: ScheduleState = INITIAL_SCHEDULE,
) {
  return attempts.reduce(
    (s, [day, result]) => applyAttempt(s, { date: addDays(D0, day), result }, cfg),
    from,
  );
}

describe("applyAttempt — single results", () => {
  it("failed: review tomorrow, not yet solved", () => {
    expect(run([[0, "failed"]])).toEqual({
      status: "in_progress",
      nextReviewDate: "2026-09-02",
      intervalStep: -1,
      consecutiveClean: 0,
      lastIntervalDays: 1,
      masteredAt: null,
      lastAttemptDate: D0,
    });
  });

  it("hints: review in 2 days and counts as solved", () => {
    expect(run([[0, "hints"]])).toMatchObject({
      status: "revising",
      nextReviewDate: "2026-09-03",
      intervalStep: -1,
      consecutiveClean: 0,
      lastIntervalDays: 2,
    });
  });

  it("clean: first ladder step", () => {
    expect(run([[0, "clean"]])).toMatchObject({
      status: "revising",
      nextReviewDate: "2026-09-04",
      intervalStep: 0,
      consecutiveClean: 1,
      lastIntervalDays: 3,
    });
  });
});

describe("applyAttempt — sequences", () => {
  it("climbs the ladder one step per clean solve", () => {
    const s = run([
      [0, "clean"],
      [3, "clean"],
    ]);
    expect(s).toMatchObject({
      intervalStep: 1,
      nextReviewDate: addDays(D0, 10),
      consecutiveClean: 2,
    });
  });

  it("stays on the last step at the top of the ladder", () => {
    const cfg = { ...config, masteryCleanStreak: 99 };
    const s = run(
      [
        [0, "clean"],
        [3, "clean"],
        [10, "clean"],
        [24, "clean"],
        [54, "clean"],
        [84, "clean"],
      ],
      cfg,
    );
    expect(s).toMatchObject({
      intervalStep: 3,
      lastIntervalDays: 30,
      nextReviewDate: addDays(D0, 114),
    });
  });

  it("failed resets the step and the clean streak", () => {
    const s = run([
      [0, "clean"],
      [3, "clean"],
      [10, "failed"],
    ]);
    expect(s).toMatchObject({
      status: "revising",
      intervalStep: -1,
      consecutiveClean: 0,
      nextReviewDate: addDays(D0, 11),
    });
    // Next clean solve starts the ladder again.
    expect(run([[11, "clean"]], config, s)).toMatchObject({ intervalStep: 0, lastIntervalDays: 3 });
  });

  it("hints keeps the step but resets the clean streak", () => {
    const s = run([
      [0, "clean"],
      [3, "clean"],
      [10, "hints"],
    ]);
    expect(s).toMatchObject({
      intervalStep: 1,
      consecutiveClean: 0,
      nextReviewDate: addDays(D0, 12),
    });
    expect(run([[12, "clean"]], config, s)).toMatchObject({
      intervalStep: 2,
      lastIntervalDays: 14,
    });
  });

  it("stays in progress while every attempt fails", () => {
    expect(
      run([
        [0, "failed"],
        [1, "failed"],
      ]).status,
    ).toBe("in_progress");
  });

  it("a fail after solving keeps the problem in revision", () => {
    expect(
      run([
        [0, "hints"],
        [2, "failed"],
      ]).status,
    ).toBe("revising");
  });
});

describe("mastery", () => {
  const path: [number, AttemptResult][] = [
    [0, "clean"], // step 0 → +3
    [3, "clean"], // step 1 → +7
    [10, "clean"], // step 2 → +14
    [24, "clean"], // gap 14 ≥ 14 and 4 clean in a row → mastered
  ];

  it("is reached after consecutive clean solves with a long enough gap", () => {
    expect(run(path.slice(0, 3)).status).toBe("revising");
    expect(run(path)).toMatchObject({
      status: "mastered",
      masteredAt: addDays(D0, 24),
      nextReviewDate: addDays(D0, 54),
      lastIntervalDays: 30,
    });
  });

  it("needs the gap before the latest solve, not just the streak", () => {
    const cfg = { ...config, masteryMinIntervalDays: 20 };
    expect(run(path, cfg).status).toBe("revising");
  });

  it("needs the full clean streak", () => {
    // Hints at day 10 breaks the streak; the day-24 clean is only 1 in a row.
    const s = run([
      [0, "clean"],
      [3, "clean"],
      [10, "hints"],
      [26, "clean"],
    ]);
    expect(s).toMatchObject({ status: "revising", consecutiveClean: 1 });
  });

  it("respects a custom streak length", () => {
    expect(run(path, { ...config, masteryCleanStreak: 5 }).status).toBe("revising");
    const single = run(
      [
        [0, "hints"],
        [14, "clean"],
      ],
      { ...config, masteryCleanStreak: 1 },
    );
    expect(single.status).toBe("mastered");
  });

  it("never masters on the first attempt, whatever the settings", () => {
    const s = run([[0, "clean"]], { ...config, masteryCleanStreak: 1, masteryMinIntervalDays: 1 });
    expect(s.status).toBe("revising");
  });

  it("drops out of the queue entirely when maintenance is off", () => {
    const s = run(path, { ...config, masteredMaintenanceDays: null });
    expect(s).toMatchObject({ status: "mastered", nextReviewDate: null });
    expect(isDue(s, addDays(D0, 400))).toBe(false);
  });

  it("a clean maintenance check keeps it mastered and schedules the next one", () => {
    const s = run([...path, [54, "clean"]]);
    expect(s).toMatchObject({
      status: "mastered",
      masteredAt: addDays(D0, 24),
      nextReviewDate: addDays(D0, 84),
    });
  });

  it("a failed maintenance check un-masters and schedules normally", () => {
    const s = run([...path, [54, "failed"]]);
    expect(s).toMatchObject({
      status: "revising",
      masteredAt: null,
      intervalStep: -1,
      consecutiveClean: 0,
      nextReviewDate: addDays(D0, 55),
    });
  });

  it("a maintenance check with hints un-masters and keeps the step", () => {
    const s = run([...path, [54, "hints"]]);
    expect(s).toMatchObject({
      status: "revising",
      intervalStep: 3,
      nextReviewDate: addDays(D0, 56),
    });
  });

  it("can be earned again after being lost", () => {
    const s = run([
      ...path,
      [54, "hints"], // un-mastered, step stays 3
      [56, "clean"], // streak 1
      [86, "clean"], // gap 30, streak 2 → mastered again
    ]);
    expect(s).toMatchObject({ status: "mastered", masteredAt: addDays(D0, 86) });
  });
});

describe("several attempts on the same day", () => {
  it("a second clean solve doesn't advance the ladder", () => {
    const once = run([[0, "clean"]]);
    const twice = run([
      [0, "clean"],
      [0, "clean"],
    ]);
    expect(twice).toEqual(once);
  });

  it("a clean solve after a same-day fail keeps tomorrow's review", () => {
    const s = run([
      [0, "failed"],
      [0, "clean"],
    ]);
    expect(s).toMatchObject({
      status: "revising",
      intervalStep: -1,
      consecutiveClean: 0,
      nextReviewDate: addDays(D0, 1),
    });
  });

  it("a fail after a same-day clean solve still resets", () => {
    const s = run([
      [0, "clean"],
      [3, "clean"],
      [3, "failed"],
    ]);
    expect(s).toMatchObject({
      intervalStep: -1,
      consecutiveClean: 0,
      nextReviewDate: addDays(D0, 4),
    });
  });

  it("hints after a same-day clean solve still applies", () => {
    const s = run([
      [0, "clean"],
      [0, "hints"],
    ]);
    expect(s).toMatchObject({
      intervalStep: 0,
      consecutiveClean: 0,
      nextReviewDate: addDays(D0, 2),
    });
  });

  it("a same-day clean solve can't create mastery", () => {
    const s = run([
      [0, "clean"],
      [3, "clean"],
      [10, "clean"],
      [10, "clean"],
    ]);
    expect(s).toMatchObject({ status: "revising", consecutiveClean: 3 });
  });

  it("a same-day clean solve on a mastered problem changes nothing", () => {
    const mastered = run([
      [0, "clean"],
      [3, "clean"],
      [10, "clean"],
      [24, "clean"],
    ]);
    expect(run([[24, "clean"]], config, mastered)).toEqual(mastered);
  });
});

describe("changed ladder", () => {
  it("caps the current step to a shorter ladder", () => {
    const cfg = { ...config, masteryCleanStreak: 99 };
    const onStep3 = run(
      [
        [0, "clean"],
        [3, "clean"],
        [10, "clean"],
        [24, "clean"],
      ],
      cfg,
    );
    expect(onStep3.intervalStep).toBe(3);
    const shorter = { ...cfg, revisionLadder: [2, 5] };
    const s = run([[54, "clean"]], shorter, onStep3);
    expect(s).toMatchObject({
      intervalStep: 1,
      lastIntervalDays: 5,
      nextReviewDate: addDays(D0, 59),
    });
  });

  it("uses a longer ladder from the next attempt without touching the current date", () => {
    const s = run([[0, "clean"]]);
    const longer = { ...config, revisionLadder: [1, 2, 4, 8, 16, 32, 64] };
    expect(s.nextReviewDate).toBe(addDays(D0, 3));
    expect(run([[3, "clean"]], longer, s)).toMatchObject({ intervalStep: 1, lastIntervalDays: 2 });
  });

  it("caps with hints too", () => {
    const cfg = { ...config, masteryCleanStreak: 99 };
    const s = run(
      [
        [0, "clean"],
        [3, "clean"],
        [10, "clean"],
      ],
      cfg,
    );
    expect(run([[24, "hints"]], { ...cfg, revisionLadder: [5] }, s).intervalStep).toBe(0);
  });
});

describe("unmaster", () => {
  const mastered = run([
    [0, "clean"],
    [3, "clean"],
    [10, "clean"],
    [24, "clean"],
  ]);

  it("returns the problem to the queue, due today, keeping its step", () => {
    expect(unmaster(mastered, "2026-10-01")).toMatchObject({
      status: "revising",
      nextReviewDate: "2026-10-01",
      consecutiveClean: 0,
      masteredAt: null,
      intervalStep: 3,
    });
  });

  it("does nothing to problems that aren't mastered", () => {
    const revising = run([[0, "clean"]]);
    expect(unmaster(revising, "2026-10-01")).toBe(revising);
  });

  it("requires a fresh clean streak to master again", () => {
    const s = run([[40, "clean"]], config, unmaster(mastered, addDays(D0, 26)));
    expect(s).toMatchObject({ status: "revising", consecutiveClean: 1 });
  });
});

describe("replaySchedule", () => {
  const attempt = (day: number, result: AttemptResult, order = day): HistoryEvent => ({
    kind: "attempt",
    date: addDays(D0, day),
    result,
    order,
  });

  it("is the initial schedule with no history", () => {
    expect(replaySchedule([], config)).toEqual(INITIAL_SCHEDULE);
  });

  it("matches applying the attempts in order, whatever order they're given in", () => {
    const events = [attempt(10, "hints"), attempt(0, "clean"), attempt(3, "clean")];
    expect(replaySchedule(events, config)).toEqual(
      run([
        [0, "clean"],
        [3, "clean"],
        [10, "hints"],
      ]),
    );
  });

  it("orders same-day attempts by their order key", () => {
    const failThenClean = replaySchedule([attempt(0, "clean", 2), attempt(0, "failed", 1)], config);
    expect(failThenClean).toMatchObject({ status: "revising", intervalStep: -1 });
    const cleanThenFail = replaySchedule([attempt(0, "clean", 1), attempt(0, "failed", 2)], config);
    expect(cleanThenFail).toMatchObject({ intervalStep: -1, nextReviewDate: addDays(D0, 1) });
  });

  it("includes manual un-masters", () => {
    const events: HistoryEvent[] = [
      attempt(0, "clean"),
      attempt(3, "clean"),
      attempt(10, "clean"),
      attempt(24, "clean"),
      { kind: "unmaster", date: addDays(D0, 30), order: 1 },
    ];
    expect(replaySchedule(events, config)).toMatchObject({
      status: "revising",
      nextReviewDate: addDays(D0, 30),
    });
  });

  it("uses the settings it is given", () => {
    const s = replaySchedule([attempt(0, "clean")], { ...config, revisionLadder: [5, 10] });
    expect(s.nextReviewDate).toBe(addDays(D0, 5));
  });
});

describe("isDue / daysOverdue / dueQueue", () => {
  const today = "2026-09-24";
  const p = (title: string, status: ScheduleState["status"], nextReviewDate: string | null) => ({
    title,
    status,
    nextReviewDate,
  });

  it("is due on or after the review date", () => {
    expect(isDue(p("a", "revising", today), today)).toBe(true);
    expect(isDue(p("a", "revising", "2026-09-20"), today)).toBe(true);
    expect(isDue(p("a", "revising", "2026-09-25"), today)).toBe(false);
    expect(isDue(p("a", "revising", null), today)).toBe(false);
    expect(isDue(p("a", "backlog", "2026-09-01"), today)).toBe(false);
    expect(isDue(p("a", "mastered", "2026-09-24"), today)).toBe(true);
  });

  it("counts days overdue", () => {
    expect(daysOverdue(p("a", "revising", "2026-09-20"), today)).toBe(4);
    expect(daysOverdue(p("a", "revising", today), today)).toBe(0);
    expect(daysOverdue(p("a", "revising", "2026-09-30"), today)).toBe(0);
  });

  it("puts oldest first and maintenance checks last", () => {
    const queue = dueQueue(
      [
        p("recent", "revising", "2026-09-23"),
        p("maintenance-old", "mastered", "2026-09-01"),
        p("future", "revising", "2026-09-25"),
        p("oldest", "in_progress", "2026-09-10"),
        p("b-tie", "revising", "2026-09-23"),
        p("backlog", "backlog", null),
        p("maintenance-new", "mastered", "2026-09-20"),
      ],
      today,
    );
    expect(queue.map((x) => x.title)).toEqual([
      "oldest",
      "b-tie",
      "recent",
      "maintenance-old",
      "maintenance-new",
    ]);
  });
});
