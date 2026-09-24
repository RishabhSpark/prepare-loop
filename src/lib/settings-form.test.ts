import { describe, expect, it } from "vitest";
import { DEFAULT_TUNABLES, TASK_KINDS } from "@/core/settings";
import { parseLadder, parseOnboardingForm, parseSettingsForm } from "./settings-form";

function form(values: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(values)) fd.set(k, v);
  return fd;
}

const onboarding = {
  timeZone: "Asia/Kolkata",
  targetDate: "2026-10-10",
  "hours-0": "4",
  "hours-1": "1.5",
  "hours-2": "1.5",
  "hours-3": "",
  "hours-4": "1.25",
  "hours-5": "1",
  "hours-6": "5",
  dailyNewProblemGoal: "3",
};

describe("parseOnboardingForm", () => {
  it("converts hours to minutes and blanks to zero", () => {
    const result = parseOnboardingForm(form(onboarding));
    expect(result.success).toBe(true);
    expect(result.data?.minutesByWeekday).toEqual([240, 90, 90, 0, 75, 60, 300]);
  });

  it("treats a blank target date as none", () => {
    expect(
      parseOnboardingForm(form({ ...onboarding, targetDate: "" })).data?.targetDate,
    ).toBeNull();
  });

  it("rejects non-numeric hours", () => {
    expect(parseOnboardingForm(form({ ...onboarding, "hours-2": "lots" })).success).toBe(false);
  });
});

describe("parseLadder", () => {
  it("accepts commas and/or spaces", () => {
    expect(parseLadder("3, 7,14  30")).toEqual([3, 7, 14, 30]);
    expect(parseLadder("")).toEqual([]);
  });
});

describe("parseSettingsForm", () => {
  const full = {
    ...onboarding,
    revisionLadder: "3, 7, 14, 30",
    hintsIntervalDays: "2",
    failedIntervalDays: "1",
    masteryCleanStreak: "2",
    masteryMinIntervalDays: "14",
    masteredMaintenanceDays: "30",
    interviewPrepWindowDays: "3",
    sdGapDays: "3",
    gmailLookbackDays: "30",
    ...Object.fromEntries(
      TASK_KINDS.map((k) => [`duration-${k}`, String(DEFAULT_TUNABLES.taskDurations[k])]),
    ),
  };

  it("parses every field", () => {
    const result = parseSettingsForm(form(full));
    expect(result.success).toBe(true);
    expect(result.data?.taskDurations).toEqual(DEFAULT_TUNABLES.taskDurations);
  });

  it("treats a blank maintenance interval as 'never'", () => {
    expect(
      parseSettingsForm(form({ ...full, masteredMaintenanceDays: "" })).data
        ?.masteredMaintenanceDays,
    ).toBeNull();
  });

  it("rejects a missing task duration", () => {
    expect(parseSettingsForm(form({ ...full, "duration-revision": "" })).success).toBe(false);
  });
});
