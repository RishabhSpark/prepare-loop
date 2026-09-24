import { addDays, diffDays, weekdayOf, type ISODate } from "./dates";
import type { ApplicationStage, AttemptResult } from "./domain";

// ---------------------------------------------------------------------------
// Patterns
// ---------------------------------------------------------------------------

export type PatternRef = { id: string; name: string; sortOrder: number };
export type ProblemPatterns = { id: string; patternIds: string[] };
export type AttemptRef = { problemId: string; result: AttemptResult; date: ISODate };

export type PatternStat = PatternRef & {
  attempts: number;
  clean: number;
  /** Clean solves / attempts, or null if the pattern hasn't been attempted. */
  cleanRate: number | null;
};

/** Clean-solve rate per pattern, over every attempt on the pattern's problems. */
export function patternStats(
  patterns: PatternRef[],
  problems: ProblemPatterns[],
  attempts: AttemptRef[],
): PatternStat[] {
  const patternsOf = new Map(problems.map((p) => [p.id, p.patternIds]));
  const totals = new Map(patterns.map((p) => [p.id, { attempts: 0, clean: 0 }]));
  for (const a of attempts) {
    for (const pid of patternsOf.get(a.problemId) ?? []) {
      const t = totals.get(pid);
      if (!t) continue;
      t.attempts += 1;
      if (a.result === "clean") t.clean += 1;
    }
  }
  return [...patterns]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((p) => {
      const t = totals.get(p.id)!;
      return { ...p, ...t, cleanRate: t.attempts === 0 ? null : t.clean / t.attempts };
    });
}

/**
 * Patterns from weakest to strongest for choosing new problems: patterns already started
 * by lowest clean-solve rate (ties in the user's pattern order), then patterns not started
 * yet, in pattern order.
 */
export function rankPatternsForPractice(stats: PatternStat[]): PatternStat[] {
  const started = stats
    .filter((s) => s.cleanRate !== null)
    .sort((a, b) =>
      a.cleanRate === b.cleanRate ? a.sortOrder - b.sortOrder : a.cleanRate! - b.cleanRate!,
    );
  const notStarted = stats
    .filter((s) => s.cleanRate === null)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  return [...started, ...notStarted];
}

// ---------------------------------------------------------------------------
// Streaks and weeks
// ---------------------------------------------------------------------------

/**
 * Consecutive days with activity, ending today — or ending yesterday if nothing has been
 * done yet today (the streak is still alive until the day is over).
 */
export function currentStreak(activeDates: Iterable<ISODate>, today: ISODate): number {
  const days = new Set(activeDates);
  let day = days.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (days.has(day)) {
    streak += 1;
    day = addDays(day, -1);
  }
  return streak;
}

/** The Monday of the week containing `date`. */
export function weekStart(date: ISODate): ISODate {
  return addDays(date, -((weekdayOf(date) + 6) % 7));
}

/** Counts of `dates` per week for the `weeks` weeks ending with the current one, oldest first. */
export function countPerWeek(
  dates: Iterable<ISODate>,
  today: ISODate,
  weeks: number,
): { weekStart: ISODate; count: number }[] {
  const current = weekStart(today);
  const buckets = Array.from({ length: weeks }, (_, i) => ({
    weekStart: addDays(current, -7 * (weeks - 1 - i)),
    count: 0,
  }));
  const first = buckets[0]!.weekStart;
  for (const d of dates) {
    if (d < first || d > addDays(current, 6)) continue;
    const index = Math.floor(diffDays(first, d) / 7);
    buckets[index]!.count += 1;
  }
  return buckets;
}

/** The date each problem was first attempted — i.e. when it left the backlog. */
export function firstAttemptDates(attempts: AttemptRef[]): ISODate[] {
  const first = new Map<string, ISODate>();
  for (const a of attempts) {
    const prev = first.get(a.problemId);
    if (!prev || a.date < prev) first.set(a.problemId, a.date);
  }
  return [...first.values()];
}

/** New-problem goal for the week starting `monday`: the daily goal on each day with study time. */
export function weeklyNewProblemGoal(
  settings: { minutesByWeekday: number[]; dailyNewProblemGoal: number },
  monday: ISODate,
): number {
  let total = 0;
  for (let i = 0; i < 7; i++) {
    if ((settings.minutesByWeekday[weekdayOf(addDays(monday, i))] ?? 0) > 0) {
      total += settings.dailyNewProblemGoal;
    }
  }
  return total;
}

// ---------------------------------------------------------------------------
// Pipeline
// ---------------------------------------------------------------------------

/** Stages in pipeline order, excluding the closed ones. */
export const FUNNEL_STAGES = [
  "wishlist",
  "applied",
  "recruiter_screen",
  "technical_screen",
  "onsite",
  "offer",
] as const satisfies readonly ApplicationStage[];

/**
 * How many applications reached at least each stage, based on every stage they have been
 * in (so a rejection after an onsite still counts towards "onsite").
 */
export function funnel(
  stageHistories: ApplicationStage[][],
): { stage: ApplicationStage; count: number }[] {
  const order = new Map<ApplicationStage, number>(FUNNEL_STAGES.map((s, i) => [s, i]));
  const furthest = stageHistories.map((stages) =>
    Math.max(-1, ...stages.map((s) => order.get(s) ?? -1)),
  );
  return FUNNEL_STAGES.map((stage, i) => ({
    stage,
    count: furthest.filter((f) => f >= i).length,
  }));
}

// ---------------------------------------------------------------------------
// Time
// ---------------------------------------------------------------------------

export type PlanItemTime = {
  date: ISODate;
  estMinutes: number;
  actualMinutes: number | null;
  status: "pending" | "done" | "skipped";
};

/**
 * Planned vs actual minutes per day. "Planned" counts every task on the plan; "actual" is
 * the recorded time of done tasks (falling back to the estimate when none was entered).
 */
export function plannedVsActual(
  items: PlanItemTime[],
  dates: ISODate[],
): { date: ISODate; planned: number; actual: number }[] {
  return dates.map((date) => {
    const day = items.filter((i) => i.date === date);
    return {
      date,
      planned: day.reduce((sum, i) => sum + i.estMinutes, 0),
      actual: day
        .filter((i) => i.status === "done")
        .reduce((sum, i) => sum + (i.actualMinutes ?? i.estMinutes), 0),
    };
  });
}
