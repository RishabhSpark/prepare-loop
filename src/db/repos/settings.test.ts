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

  beforeEach(async () => {
    db = await openTestDb();
    alice = await createUser(db);
    bob = await createUser(db);
  });

  it("returns null before onboarding", async () => {
    expect(await getSettings(db, alice)).toBeNull();
  });

  it("stores onboarding answers with default tunables", async () => {
    await completeOnboarding(db, alice, answers);
    expect(await getSettings(db, alice)).toEqual({ ...answers, ...DEFAULT_TUNABLES });
  });

  it("updates settings in place and keeps users separate", async () => {
    await completeOnboarding(db, alice, answers);
    await completeOnboarding(db, bob, { ...answers, dailyNewProblemGoal: 5 });
    const updated = {
      ...(await getSettings(db, alice))!,
      revisionLadder: [2, 4, 8],
      targetDate: null,
    };
    await saveSettings(db, alice, updated);

    expect(await getSettings(db, alice)).toEqual(updated);
    expect((await getSettings(db, bob))?.dailyNewProblemGoal).toBe(5);
    expect((await getSettings(db, bob))?.revisionLadder).toEqual([3, 7, 14, 30]);
  });

  it("refuses invalid settings", async () => {
    await completeOnboarding(db, alice, answers);
    await expect(
      async () =>
        await saveSettings(db, alice, { ...(await getSettings(db, alice))!, revisionLadder: [] }),
    ).rejects.toThrow();
    expect((await getSettings(db, alice))?.revisionLadder).toEqual([3, 7, 14, 30]);
  });
});
