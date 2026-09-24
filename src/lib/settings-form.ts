import {
  TASK_KINDS,
  onboardingSchema,
  userSettingsSchema,
  type TaskDurations,
} from "@/core/settings";
import { num, str } from "./forms";

export const SETTINGS_LABELS: Record<string, string> = {
  timeZone: "Time zone",
  targetDate: "Target date",
  minutesByWeekday: "Weekly time budget",
  dailyNewProblemGoal: "Daily new-problem goal",
  revisionLadder: "Revision ladder",
  hintsIntervalDays: "Review after solving with hints",
  failedIntervalDays: "Review after failing",
  masteryCleanStreak: "Clean solves needed for mastery",
  masteryMinIntervalDays: "Minimum gap for mastery",
  masteredMaintenanceDays: "Maintenance check for mastered problems",
  taskDurations: "Task durations",
  interviewPrepWindowDays: "Interview prep window",
  sdGapDays: "System design gap",
  gmailLookbackDays: "Email look-back",
};

/** Hours (possibly fractional) per weekday from fields `hours-0` … `hours-6`, in minutes. */
function minutesByWeekday(fd: FormData): number[] {
  return Array.from({ length: 7 }, (_, i) => {
    const hours = num(fd, `hours-${i}`) ?? 0;
    return Math.round(hours * 60);
  });
}

function onboardingValues(fd: FormData) {
  return {
    timeZone: str(fd, "timeZone"),
    targetDate: str(fd, "targetDate") || null,
    minutesByWeekday: minutesByWeekday(fd),
    dailyNewProblemGoal: num(fd, "dailyNewProblemGoal") ?? 0,
  };
}

export function parseOnboardingForm(fd: FormData) {
  return onboardingSchema.safeParse(onboardingValues(fd));
}

/** "3, 7, 14 30" → [3, 7, 14, 30] */
export function parseLadder(text: string): number[] {
  return text
    .split(/[\s,]+/)
    .filter(Boolean)
    .map(Number);
}

export function parseSettingsForm(fd: FormData) {
  const taskDurations = Object.fromEntries(
    TASK_KINDS.map((k) => [k, num(fd, `duration-${k}`)]),
  ) as TaskDurations;
  return userSettingsSchema.safeParse({
    ...onboardingValues(fd),
    revisionLadder: parseLadder(str(fd, "revisionLadder")),
    hintsIntervalDays: num(fd, "hintsIntervalDays"),
    failedIntervalDays: num(fd, "failedIntervalDays"),
    masteryCleanStreak: num(fd, "masteryCleanStreak"),
    masteryMinIntervalDays: num(fd, "masteryMinIntervalDays"),
    masteredMaintenanceDays: num(fd, "masteredMaintenanceDays"),
    taskDurations,
    interviewPrepWindowDays: num(fd, "interviewPrepWindowDays"),
    sdGapDays: num(fd, "sdGapDays"),
    gmailLookbackDays: num(fd, "gmailLookbackDays"),
  });
}
