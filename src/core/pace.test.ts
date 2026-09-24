import { describe, expect, it } from "vitest";
import { pace } from "./pace";

const weekdaysOnly = [0, 60, 60, 60, 60, 60, 0];
const today = "2026-09-24"; // Thursday

describe("pace", () => {
  it("is null without a target or once it has passed", () => {
    const base = { backlog: 5, today, minutesByWeekday: weekdaysOnly, dailyNewProblemGoal: 2 };
    expect(pace({ ...base, targetDate: null })).toBeNull();
    expect(pace({ ...base, targetDate: today })).toBeNull();
    expect(pace({ ...base, targetDate: "2026-09-01" })).toBeNull();
  });

  it("counts only days with study time before the target", () => {
    // Thu, Fri, (Sat, Sun off), Mon, Tue — target Wed 09-30.
    const p = pace({
      backlog: 12,
      targetDate: "2026-09-30",
      today,
      minutesByWeekday: weekdaysOnly,
      dailyNewProblemGoal: 3,
    })!;
    expect(p.studyDaysLeft).toBe(4);
    expect(p.requiredPerDay).toBe(3);
    expect(p.status).toBe("on_track");
    expect(p.projectedFinish).toBe("2026-09-29");
  });

  it("flags falling behind and projects the finish date", () => {
    const p = pace({
      backlog: 12,
      targetDate: "2026-09-30",
      today,
      minutesByWeekday: weekdaysOnly,
      dailyNewProblemGoal: 2,
    })!;
    expect(p.status).toBe("behind");
    expect(p.projectedFinish).toBe("2026-10-01"); // Thu, Fri, Mon, Tue, Wed, Thu
  });

  it("handles an empty backlog, no study days and a zero goal", () => {
    expect(
      pace({
        backlog: 0,
        targetDate: "2026-10-01",
        today,
        minutesByWeekday: weekdaysOnly,
        dailyNewProblemGoal: 1,
      }),
    ).toMatchObject({ status: "clear", requiredPerDay: 0, projectedFinish: today });

    const noTime = pace({
      backlog: 3,
      targetDate: "2026-10-01",
      today,
      minutesByWeekday: [0, 0, 0, 0, 0, 0, 0],
      dailyNewProblemGoal: 1,
    })!;
    expect(noTime).toMatchObject({ studyDaysLeft: 0, status: "behind", projectedFinish: null });
    expect(noTime.requiredPerDay).toBe(Number.POSITIVE_INFINITY);

    expect(
      pace({
        backlog: 3,
        targetDate: "2026-10-30",
        today,
        minutesByWeekday: weekdaysOnly,
        dailyNewProblemGoal: 0,
      })?.projectedFinish,
    ).toBeNull();
  });
});
