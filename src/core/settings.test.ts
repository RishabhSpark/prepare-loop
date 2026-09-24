import { describe, expect, it } from "vitest";
import {
  DEFAULT_TUNABLES,
  daysUntilTarget,
  ladderSchema,
  minutesForDate,
  onboardingSchema,
  tunablesSchema,
  userSettingsSchema,
  withDefaultTunables,
  type OnboardingAnswers,
} from "./settings";

const answers: OnboardingAnswers = {
  timeZone: "Asia/Kolkata",
  targetDate: "2026-10-10",
  minutesByWeekday: [240, 90, 90, 90, 90, 90, 300],
  dailyNewProblemGoal: 3,
};

describe("defaults", () => {
  it("are themselves valid", () => {
    expect(tunablesSchema.safeParse(DEFAULT_TUNABLES).success).toBe(true);
  });

  it("combine with onboarding answers into valid settings", () => {
    const settings = withDefaultTunables(answers);
    expect(userSettingsSchema.parse(settings)).toEqual(settings);
    expect(settings.taskDurations.patternStudy).toBe(60);
  });

  it("are copied, not shared", () => {
    const settings = withDefaultTunables(answers);
    settings.revisionLadder.push(60);
    expect(DEFAULT_TUNABLES.revisionLadder).toEqual([3, 7, 14, 30]);
  });
});

describe("ladderSchema", () => {
  it("accepts strictly increasing positive steps", () => {
    expect(ladderSchema.safeParse([1]).success).toBe(true);
    expect(ladderSchema.safeParse([2, 5, 10, 21, 45]).success).toBe(true);
  });

  it.each([
    ["empty", []],
    ["zero", [0, 3]],
    ["negative", [-1, 3]],
    ["fractional", [1.5, 3]],
    ["not increasing", [3, 3, 7]],
    ["decreasing", [7, 3]],
  ])("rejects %s ladders", (_label, ladder) => {
    expect(ladderSchema.safeParse(ladder).success).toBe(false);
  });
});

describe("onboardingSchema", () => {
  it("accepts complete answers and a missing target date", () => {
    expect(onboardingSchema.safeParse(answers).success).toBe(true);
    expect(onboardingSchema.safeParse({ ...answers, targetDate: null }).success).toBe(true);
  });

  it("rejects bad time zones, dates and budgets", () => {
    expect(onboardingSchema.safeParse({ ...answers, timeZone: "Mars/Base" }).success).toBe(false);
    expect(onboardingSchema.safeParse({ ...answers, targetDate: "2026-13-01" }).success).toBe(
      false,
    );
    expect(onboardingSchema.safeParse({ ...answers, minutesByWeekday: [60] }).success).toBe(false);
    expect(
      onboardingSchema.safeParse({ ...answers, minutesByWeekday: [0, 0, 0, 0, 0, 0, 2000] })
        .success,
    ).toBe(false);
  });
});

describe("tunablesSchema", () => {
  it("allows turning off mastered maintenance", () => {
    expect(
      tunablesSchema.safeParse({ ...DEFAULT_TUNABLES, masteredMaintenanceDays: null }).success,
    ).toBe(true);
  });

  it("rejects a zero task duration", () => {
    const taskDurations = { ...DEFAULT_TUNABLES.taskDurations, revision: 0 };
    expect(tunablesSchema.safeParse({ ...DEFAULT_TUNABLES, taskDurations }).success).toBe(false);
  });
});

describe("minutesForDate", () => {
  it("uses the budget for that day of the week", () => {
    expect(minutesForDate(answers, "2026-09-27")).toBe(240); // Sunday
    expect(minutesForDate(answers, "2026-09-24")).toBe(90); // Thursday
    expect(minutesForDate(answers, "2026-09-26")).toBe(300); // Saturday
  });
});

describe("daysUntilTarget", () => {
  it("counts days to the target date", () => {
    expect(daysUntilTarget(answers, "2026-09-24")).toBe(16);
    expect(daysUntilTarget(answers, "2026-10-10")).toBe(0);
    expect(daysUntilTarget(answers, "2026-10-12")).toBe(-2);
  });

  it("is null without a target date", () => {
    expect(daysUntilTarget({ targetDate: null }, "2026-09-24")).toBeNull();
  });
});
