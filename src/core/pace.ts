import { addDays, type ISODate } from "./dates";
import { minutesForDate } from "./settings";

export type Pace = {
  backlog: number;
  /** Days from today up to (not including) the target date with study time. */
  studyDaysLeft: number;
  /** New problems per study day needed to clear the backlog by the target date. */
  requiredPerDay: number;
  goalPerDay: number;
  status: "clear" | "on_track" | "behind";
  /** When the backlog is cleared at the current goal, or null if it never is. */
  projectedFinish: ISODate | null;
};

const MAX_PROJECTION_DAYS = 3650;

/**
 * Whether the backlog can be finished by the target date at the user's daily goal. Returns
 * null without a target date or once it has passed. It only warns; it never changes the goal.
 */
export function pace({
  backlog,
  targetDate,
  today,
  minutesByWeekday,
  dailyNewProblemGoal,
}: {
  backlog: number;
  targetDate: ISODate | null;
  today: ISODate;
  minutesByWeekday: number[];
  dailyNewProblemGoal: number;
}): Pace | null {
  if (!targetDate || targetDate <= today) return null;
  const hasTime = (d: ISODate) => minutesForDate({ minutesByWeekday }, d) > 0;

  let studyDaysLeft = 0;
  for (let d = today; d < targetDate; d = addDays(d, 1)) if (hasTime(d)) studyDaysLeft += 1;

  let projectedFinish: ISODate | null = null;
  if (backlog === 0) projectedFinish = today;
  else if (dailyNewProblemGoal > 0 && minutesByWeekday.some((m) => m > 0)) {
    let left = backlog;
    for (let i = 0, d = today; i < MAX_PROJECTION_DAYS; i++, d = addDays(d, 1)) {
      if (!hasTime(d)) continue;
      left -= dailyNewProblemGoal;
      if (left <= 0) {
        projectedFinish = d;
        break;
      }
    }
  }

  const requiredPerDay =
    backlog === 0 ? 0 : studyDaysLeft === 0 ? Number.POSITIVE_INFINITY : backlog / studyDaysLeft;
  return {
    backlog,
    studyDaysLeft,
    requiredPerDay,
    goalPerDay: dailyNewProblemGoal,
    status: backlog === 0 ? "clear" : requiredPerDay <= dailyNewProblemGoal ? "on_track" : "behind",
    projectedFinish,
  };
}
