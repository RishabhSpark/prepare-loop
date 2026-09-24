import { addDays, type ISODate } from "./dates";
import type { ApplicationStage } from "./domain";
import {
  firstAttemptDates,
  patternStats,
  type AttemptRef,
  type PatternRef,
  type PlanItemTime,
} from "./stats";

export type WeekSummaryInput = {
  weekStart: ISODate;
  planItems: PlanItemTime[];
  attempts: AttemptRef[];
  patterns: PatternRef[];
  problems: { id: string; patternIds: string[] }[];
  practiceDates: ISODate[];
  conceptReviewDates: ISODate[];
  /** Stage changes, dated in the user's time zone. */
  stageEvents: { date: ISODate; fromStage: ApplicationStage | null; toStage: ApplicationStage }[];
  interviewDates: ISODate[];
};

export type WeekSummary = {
  weekStart: ISODate;
  weekEnd: ISODate;
  tasks: { total: number; done: number; skipped: number };
  minutes: { planned: number; actual: number };
  problems: { started: number; attempts: number; clean: number };
  patterns: { name: string; attempts: number; clean: number; cleanRate: number }[];
  systemDesign: { practices: number; conceptReviews: number };
  pipeline: {
    added: number;
    moved: number;
    offers: number;
    rejections: number;
    interviews: number;
  };
};

/** Numbers for the week starting on `weekStart` (a Monday), Monday to Sunday inclusive. */
export function weekSummary(input: WeekSummaryInput): WeekSummary {
  const start = input.weekStart;
  const end = addDays(start, 6);
  const inWeek = (d: ISODate) => d >= start && d <= end;

  const items = input.planItems.filter((i) => inWeek(i.date));
  const attempts = input.attempts.filter((a) => inWeek(a.date));
  const events = input.stageEvents.filter((e) => inWeek(e.date));

  return {
    weekStart: start,
    weekEnd: end,
    tasks: {
      total: items.length,
      done: items.filter((i) => i.status === "done").length,
      skipped: items.filter((i) => i.status === "skipped").length,
    },
    minutes: {
      planned: items.reduce((s, i) => s + i.estMinutes, 0),
      actual: items
        .filter((i) => i.status === "done")
        .reduce((s, i) => s + (i.actualMinutes ?? i.estMinutes), 0),
    },
    problems: {
      started: firstAttemptDates(input.attempts).filter(inWeek).length,
      attempts: attempts.length,
      clean: attempts.filter((a) => a.result === "clean").length,
    },
    patterns: patternStats(input.patterns, input.problems, attempts)
      .filter((p) => p.cleanRate !== null)
      .map((p) => ({ name: p.name, attempts: p.attempts, clean: p.clean, cleanRate: p.cleanRate! }))
      .sort((a, b) => a.cleanRate - b.cleanRate),
    systemDesign: {
      practices: input.practiceDates.filter(inWeek).length,
      conceptReviews: input.conceptReviewDates.filter(inWeek).length,
    },
    pipeline: {
      added: events.filter((e) => e.fromStage === null).length,
      moved: events.filter((e) => e.fromStage !== null).length,
      offers: events.filter((e) => e.toStage === "offer").length,
      rejections: events.filter((e) => e.toStage === "rejected").length,
      interviews: input.interviewDates.filter(inWeek).length,
    },
  };
}
