import { z } from "zod";
import { diffDays, isISODate, isValidTimeZone, weekdayOf, type ISODate } from "./dates";

/**
 * Settings are split in two:
 * - answers only the user can give (time zone, target date, time budget, goal) — asked at
 *   onboarding, never defaulted to a guess about the user;
 * - tunable numbers for the app's logic (ladder, estimates, mastery rules) — these have
 *   sensible defaults and are all editable.
 */

export const TASK_KINDS = [
  "revision",
  "newEasy",
  "newMedium",
  "newHard",
  "patternStudy",
  "sdPractice",
  "sdConceptReview",
  "followUp",
  "interviewPrep",
] as const;
export type TaskKind = (typeof TASK_KINDS)[number];

export type TaskDurations = Record<TaskKind, number>;

export const TASK_KIND_LABELS: Record<TaskKind, string> = {
  revision: "Revision",
  newEasy: "New easy problem",
  newMedium: "New medium problem",
  newHard: "New hard problem",
  patternStudy: "Study a pattern",
  sdPractice: "System design practice",
  sdConceptReview: "System design concept review",
  followUp: "Application follow-up",
  interviewPrep: "Interview prep",
};

const positiveInt = (max: number) => z.int().min(1).max(max);

export const ladderSchema = z
  .array(positiveInt(365))
  .min(1, "The ladder needs at least one step")
  .max(20, "The ladder can have at most 20 steps")
  .refine((steps) => steps.every((d, i) => i === 0 || d > steps[i - 1]!), {
    message: "Each step must be longer than the one before it",
  });

export const taskDurationsSchema = z.object(
  Object.fromEntries(TASK_KINDS.map((k) => [k, positiveInt(600)])) as Record<
    TaskKind,
    ReturnType<typeof positiveInt>
  >,
);

export const tunablesSchema = z.object({
  revisionLadder: ladderSchema,
  hintsIntervalDays: positiveInt(365),
  failedIntervalDays: positiveInt(365),
  masteryCleanStreak: positiveInt(10),
  masteryMinIntervalDays: positiveInt(365),
  /** Days until a mastered problem resurfaces for a maintenance check; null = never. */
  masteredMaintenanceDays: positiveInt(730).nullable(),
  taskDurations: taskDurationsSchema,
  interviewPrepWindowDays: positiveInt(30),
  sdGapDays: positiveInt(60),
  gmailLookbackDays: positiveInt(365),
});
export type Tunables = z.infer<typeof tunablesSchema>;

export const DEFAULT_TUNABLES: Tunables = {
  revisionLadder: [3, 7, 14, 30],
  hintsIntervalDays: 2,
  failedIntervalDays: 1,
  masteryCleanStreak: 2,
  masteryMinIntervalDays: 14,
  masteredMaintenanceDays: 30,
  taskDurations: {
    revision: 15,
    newEasy: 20,
    newMedium: 35,
    newHard: 45,
    patternStudy: 60,
    sdPractice: 45,
    sdConceptReview: 20,
    followUp: 5,
    interviewPrep: 30,
  },
  interviewPrepWindowDays: 3,
  sdGapDays: 3,
  gmailLookbackDays: 30,
};

const isoDate = z.string().refine(isISODate, "Use a valid YYYY-MM-DD date");

export const onboardingSchema = z.object({
  timeZone: z.string().refine(isValidTimeZone, "Unknown time zone"),
  targetDate: isoDate.nullable(),
  /** Index 0 = Sunday … 6 = Saturday. */
  minutesByWeekday: z
    .array(
      z
        .int()
        .min(0)
        .max(24 * 60),
    )
    .length(7),
  dailyNewProblemGoal: z.int().min(0).max(50),
});
export type OnboardingAnswers = z.infer<typeof onboardingSchema>;

export const userSettingsSchema = onboardingSchema.extend(tunablesSchema.shape);
export type UserSettings = z.infer<typeof userSettingsSchema>;

export function withDefaultTunables(answers: OnboardingAnswers): UserSettings {
  return { ...answers, ...structuredClone(DEFAULT_TUNABLES) };
}

/** Minutes the user said they have available on `date`. */
export function minutesForDate(settings: Pick<UserSettings, "minutesByWeekday">, date: ISODate) {
  return settings.minutesByWeekday[weekdayOf(date)] ?? 0;
}

/** Days from `today` until the target date (negative once it has passed), or null if unset. */
export function daysUntilTarget(
  settings: Pick<UserSettings, "targetDate">,
  today: ISODate,
): number | null {
  return settings.targetDate ? diffDays(today, settings.targetDate) : null;
}
