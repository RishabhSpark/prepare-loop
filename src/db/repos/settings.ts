import { eq } from "drizzle-orm";
import {
  userSettingsSchema,
  withDefaultTunables,
  type OnboardingAnswers,
  type UserSettings,
} from "@/core/settings";
import type { Db } from "../client";
import { userSettings } from "../schema";

type Row = typeof userSettings.$inferSelect;

function toSettings(row: Row): UserSettings {
  return {
    timeZone: row.timeZone,
    targetDate: row.targetDate,
    minutesByWeekday: row.minutesByWeekday,
    dailyNewProblemGoal: row.dailyNewProblemGoal,
    revisionLadder: row.revisionLadder,
    hintsIntervalDays: row.hintsIntervalDays,
    failedIntervalDays: row.failedIntervalDays,
    masteryCleanStreak: row.masteryCleanStreak,
    masteryMinIntervalDays: row.masteryMinIntervalDays,
    masteredMaintenanceDays: row.masteredMaintenanceDays,
    taskDurations: row.taskDurations,
    interviewPrepWindowDays: row.interviewPrepWindowDays,
    sdGapDays: row.sdGapDays,
    gmailLookbackDays: row.gmailLookbackDays,
  };
}

/** The user's settings, or null if they haven't finished onboarding. */
export async function getSettings(db: Db, userId: string): Promise<UserSettings | null> {
  const row = (await db.select().from(userSettings).where(eq(userSettings.userId, userId)))[0];
  return row ? toSettings(row) : null;
}

/** Store onboarding answers together with default tunables (overwrites existing settings). */
export async function completeOnboarding(db: Db, userId: string, answers: OnboardingAnswers) {
  return await saveSettings(db, userId, withDefaultTunables(answers));
}

export async function saveSettings(
  db: Db,
  userId: string,
  settings: UserSettings,
): Promise<UserSettings> {
  const values = userSettingsSchema.parse(settings);
  await db
    .insert(userSettings)
    .values({ userId, ...values })
    .onConflictDoUpdate({ target: userSettings.userId, set: { ...values, updatedAt: new Date() } });
  return values;
}
