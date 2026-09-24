import { beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_TUNABLES, type OnboardingAnswers } from "@/core/settings";
import { openTestDb, type Db } from "../client";
import { createUser } from "../test-helpers";
import { completeOnboarding, getSettings, saveSettings } from "./settings";

const answers: OnboardingAnswers = {
  timeZone: "Europe/Berlin",
  targetDate: "2026-10-15",
  minutesByWeekday: [0, 60, 60, 60, 60, 60, 180],
  dailyNewProblemGoal: 2,
};

describe("settings repository", () => {
  let db: Db;
  let alice: string;
  let bob: string;

  beforeEach(() => {
    db = openTestDb();
    alice = createUser(db);
    bob = createUser(db);
  });

  it("returns null before onboarding", () => {
    expect(getSettings(db, alice)).toBeNull();
  });

  it("stores onboarding answers with default tunables", () => {
    completeOnboarding(db, alice, answers);
    expect(getSettings(db, alice)).toEqual({ ...answers, ...DEFAULT_TUNABLES });
  });

  it("updates settings in place and keeps users separate", () => {
    completeOnboarding(db, alice, answers);
    completeOnboarding(db, bob, { ...answers, dailyNewProblemGoal: 5 });
    const updated = { ...getSettings(db, alice)!, revisionLadder: [2, 4, 8], targetDate: null };
    saveSettings(db, alice, updated);

    expect(getSettings(db, alice)).toEqual(updated);
    expect(getSettings(db, bob)?.dailyNewProblemGoal).toBe(5);
    expect(getSettings(db, bob)?.revisionLadder).toEqual([3, 7, 14, 30]);
  });

  it("refuses invalid settings", () => {
    completeOnboarding(db, alice, answers);
    expect(() =>
      saveSettings(db, alice, { ...getSettings(db, alice)!, revisionLadder: [] }),
    ).toThrow();
    expect(getSettings(db, alice)?.revisionLadder).toEqual([3, 7, 14, 30]);
  });
});
