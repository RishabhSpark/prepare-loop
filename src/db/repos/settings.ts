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
export function getSettings(db: Db, userId: string): UserSettings | null {
  const row = db.select().from(userSettings).where(eq(userSettings.userId, userId)).get();
  return row ? toSettings(row) : null;
}

/** Store onboarding answers together with default tunables (overwrites existing settings). */
export function completeOnboarding(db: Db, userId: string, answers: OnboardingAnswers) {
  return saveSettings(db, userId, withDefaultTunables(answers));
}

export function saveSettings(db: Db, userId: string, settings: UserSettings): UserSettings {
  const values = userSettingsSchema.parse(settings);
  db.insert(userSettings)
    .values({ userId, ...values })
    .onConflictDoUpdate({ target: userSettings.userId, set: { ...values, updatedAt: new Date() } })
    .run();
  return values;
}
