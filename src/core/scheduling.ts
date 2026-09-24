import { addDays, diffDays, type ISODate } from "./dates";
import type { AttemptResult, ProblemStatus } from "./domain";
import type { UserSettings } from "./settings";

/**
 * Spaced-repetition scheduling.
 *
 * Rules (see docs/plan.md, Phase 2):
 * - failed → review after `failedIntervalDays` (default tomorrow); ladder step and clean
 *   streak reset.
 * - hints  → review after `hintsIntervalDays` (default 2); step unchanged; clean streak reset.
 * - clean  → one step up the ladder (e.g. 3, 7, 14, 30 days); clean streak + 1.
 * - Mastered after `masteryCleanStreak` clean solves in a row where the latest one came at
 *   least `masteryMinIntervalDays` after the previous attempt. Mastered problems leave the
 *   regular queue and come back for a maintenance check after `masteredMaintenanceDays`
 *   (null = never). A clean check keeps them mastered; anything else un-masters them.
 * - Only a day's first attempt can move a problem up the ladder: a later clean solve on the
 *   same day is recorded but doesn't count as spaced practice. Failing or needing hints
 *   later that day still applies.
 * - `intervalStep` is the index of the last ladder step reached; -1 means "not on the
 *   ladder yet", so the first clean solve lands on step 0. If the ladder is shortened the
 *   step is capped to the new last step.
 */

export type SchedulingConfig = Pick<
  UserSettings,
  | "revisionLadder"
  | "hintsIntervalDays"
  | "failedIntervalDays"
  | "masteryCleanStreak"
  | "masteryMinIntervalDays"
  | "masteredMaintenanceDays"
>;

export type ScheduleState = {
  status: ProblemStatus;
  nextReviewDate: ISODate | null;
  intervalStep: number;
  consecutiveClean: number;
  /** Days between the latest attempt and the review it scheduled. */
  lastIntervalDays: number | null;
  masteredAt: ISODate | null;
  lastAttemptDate: ISODate | null;
};

export const INITIAL_SCHEDULE: ScheduleState = {
  status: "backlog",
  nextReviewDate: null,
  intervalStep: -1,
  consecutiveClean: 0,
  lastIntervalDays: null,
  masteredAt: null,
  lastAttemptDate: null,
};

export type AttemptEvent = { date: ISODate; result: AttemptResult };

function cappedStep(step: number, ladder: number[]) {
  return Math.min(step, ladder.length - 1);
}

/** Status once a problem has been attempted and isn't mastered. */
function activeStatus(state: ScheduleState, solvedNow: boolean): ProblemStatus {
  const solvedBefore = state.status === "revising" || state.status === "mastered";
  return solvedNow || solvedBefore ? "revising" : "in_progress";
}

function scheduleIn(state: ScheduleState, date: ISODate, days: number): ScheduleState {
  return { ...state, nextReviewDate: addDays(date, days), lastIntervalDays: days };
}

/**
 * The schedule after logging `attempt`. Attempts must be applied in chronological order;
 * use `replaySchedule` when history changes.
 */
export function applyAttempt(
  state: ScheduleState,
  attempt: AttemptEvent,
  config: SchedulingConfig,
): ScheduleState {
  const { date, result } = attempt;
  const gap = state.lastAttemptDate === null ? null : diffDays(state.lastAttemptDate, date);
  const sameDay = gap === 0;
  const step = cappedStep(state.intervalStep, config.revisionLadder);
  const base = { ...state, intervalStep: step, lastAttemptDate: date };

  if (result === "failed") {
    return scheduleIn(
      {
        ...base,
        status: activeStatus(state, false),
        intervalStep: -1,
        consecutiveClean: 0,
        masteredAt: null,
      },
      date,
      config.failedIntervalDays,
    );
  }

  if (result === "hints") {
    return scheduleIn(
      { ...base, status: activeStatus(state, true), consecutiveClean: 0, masteredAt: null },
      date,
      config.hintsIntervalDays,
    );
  }

  // Clean solve.
  if (sameDay) {
    // Recorded, but not spaced practice: keep the schedule set earlier today.
    return {
      ...base,
      status: state.status === "mastered" ? "mastered" : activeStatus(state, true),
    };
  }

  const consecutiveClean = state.consecutiveClean + 1;

  if (state.status === "mastered") {
    // Maintenance check passed.
    const next = config.masteredMaintenanceDays;
    return {
      ...base,
      consecutiveClean,
      nextReviewDate: next === null ? null : addDays(date, next),
      lastIntervalDays: next,
    };
  }

  const nextStep = cappedStep(step + 1, config.revisionLadder);
  const becomesMastered =
    consecutiveClean >= config.masteryCleanStreak &&
    gap !== null &&
    gap >= config.masteryMinIntervalDays;

  if (becomesMastered) {
    const next = config.masteredMaintenanceDays;
    return {
      ...base,
      status: "mastered",
      intervalStep: nextStep,
      consecutiveClean,
      masteredAt: date,
      nextReviewDate: next === null ? null : addDays(date, next),
      lastIntervalDays: next,
    };
  }

  return scheduleIn(
    { ...base, status: "revising", intervalStep: nextStep, consecutiveClean },
    date,
    config.revisionLadder[nextStep]!,
  );
}

/** Manually un-master a problem: it goes back into the regular queue, due `today`. */
export function unmaster(state: ScheduleState, today: ISODate): ScheduleState {
  if (state.status !== "mastered") return state;
  return {
    ...state,
    status: "revising",
    consecutiveClean: 0,
    masteredAt: null,
    nextReviewDate: today,
    lastIntervalDays: null,
  };
}

export type HistoryEvent =
  | { kind: "attempt"; date: ISODate; result: AttemptResult; order: number }
  | { kind: "unmaster"; date: ISODate; order: number };

/**
 * Rebuilds a problem's schedule from its full history (attempts plus manual un-masters),
 * using the current settings. Events are ordered by date, then by `order` (e.g. the time
 * they were logged).
 */
export function replaySchedule(events: HistoryEvent[], config: SchedulingConfig): ScheduleState {
  const sorted = [...events].sort((a, b) =>
    a.date === b.date ? a.order - b.order : a.date < b.date ? -1 : 1,
  );
  return sorted.reduce<ScheduleState>(
    (state, event) =>
      event.kind === "attempt" ? applyAttempt(state, event, config) : unmaster(state, event.date),
    INITIAL_SCHEDULE,
  );
}

export type Reviewable = {
  status: ProblemStatus;
  nextReviewDate: ISODate | null;
};

export function isDue(problem: Reviewable, today: ISODate): boolean {
  return (
    problem.status !== "backlog" &&
    problem.nextReviewDate !== null &&
    problem.nextReviewDate <= today
  );
}

/** Days past the review date (0 when due today). */
export function daysOverdue(problem: Reviewable, today: ISODate): number {
  return problem.nextReviewDate === null ? 0 : Math.max(0, diffDays(problem.nextReviewDate, today));
}

/**
 * Due problems for `today`: regular reviews first, then maintenance checks of mastered
 * problems; each group oldest review date first.
 */
export function dueQueue<T extends Reviewable & { title: string }>(
  problems: T[],
  today: ISODate,
): T[] {
  return problems
    .filter((p) => isDue(p, today))
    .sort((a, b) => {
      const aMaint = a.status === "mastered" ? 1 : 0;
      const bMaint = b.status === "mastered" ? 1 : 0;
      if (aMaint !== bMaint) return aMaint - bMaint;
      if (a.nextReviewDate !== b.nextReviewDate)
        return a.nextReviewDate! < b.nextReviewDate! ? -1 : 1;
      return a.title.localeCompare(b.title);
    });
}
