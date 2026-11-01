import "server-only";
import { addDays, todayFor, type ISODate } from "@/core/dates";
import type { UserSettings } from "@/core/settings";
import {
  countPerWeek,
  currentStreak,
  firstAttemptDates,
  funnel,
  patternStats,
  plannedVsActual,
  weekStart,
  weeklyNewProblemGoal,
} from "@/core/stats";
import { weekSummary } from "@/core/weekly";
import type { Db } from "@/db/client";
import { listAllStageEvents, stageHistories } from "@/db/repos/applications";
import { listAllAttempts } from "@/db/repos/attempts";
import { listInterviews } from "@/db/repos/interviews";
import { listPatterns } from "@/db/repos/patterns";
import { activeDates, listPlanItems } from "@/db/repos/plans";
import { listProblems } from "@/db/repos/problems";
import { listConceptReviews } from "@/db/repos/sd-concepts";
import { listPractices } from "@/db/repos/sd-practices";
import { getReflection } from "@/db/repos/weekly-reviews";

/**
 * The numbers behind the Dashboard and Weekly review pages, computed once here so the
 * pages and the API (`prepareloop stats`, `prepareloop weekly`) always agree.
 */

const WEEKS = 8;
const DAYS = 14;

export async function dashboardStats(
  db: Db,
  userId: string,
  settings: UserSettings,
  today: ISODate,
) {
  const problems = await listProblems(db, userId);
  const attempts = await listAllAttempts(db, userId);
  const weekly = countPerWeek(firstAttemptDates(attempts), today, WEEKS).map((w) => ({
    ...w,
    goal: weeklyNewProblemGoal(settings, w.weekStart),
  }));
  const patterns = patternStats(
    await listPatterns(db, userId),
    problems.map((p) => ({ id: p.id, patternIds: p.patterns.map((x) => x.id) })),
    attempts,
  ).filter((s) => s.cleanRate !== null);
  patterns.sort((a, b) => a.cleanRate! - b.cleanRate! || a.sortOrder - b.sortOrder);

  const practices = await listPractices(db, userId);
  const reviews = await listConceptReviews(db, userId);
  const monthAgo = addDays(today, -29);
  const days = Array.from({ length: DAYS }, (_, i) => addDays(today, i - DAYS + 1));
  const stages = funnel([...(await stageHistories(db, userId)).values()]);
  return {
    streakDays: currentStreak(await activeDates(db, userId), today),
    problems: {
      started: problems.filter((p) => p.status !== "backlog").length,
      mastered: problems.filter((p) => p.status === "mastered").length,
      backlog: problems.filter((p) => p.status === "backlog").length,
      total: problems.length,
    },
    systemDesign: {
      practices: practices.length,
      practicesLast30Days: practices.filter((p) => p.date >= monthAgo).length,
      conceptReviews: reviews.length,
    },
    /** Problems attempted for the first time per week, against the weekly goal. */
    newProblemsPerWeek: weekly,
    /** Clean-solve rate per pattern, weakest first. */
    patternStrength: patterns,
    /** Planned vs actual minutes per day, last two weeks. */
    timePerDay: plannedVsActual(await listPlanItems(db, userId, days[0]!, today), days),
    /** How many applications reached at least each stage. */
    applicationFunnel: stages,
  };
}

export async function weekReview(
  db: Db,
  userId: string,
  settings: UserSettings,
  anyDayInWeek: ISODate,
) {
  const monday = weekStart(anyDayInWeek);
  const sunday = addDays(monday, 6);
  const summary = weekSummary({
    weekStart: monday,
    planItems: await listPlanItems(db, userId, monday, sunday),
    attempts: await listAllAttempts(db, userId),
    patterns: await listPatterns(db, userId),
    problems: (await listProblems(db, userId)).map((p) => ({
      id: p.id,
      patternIds: p.patterns.map((x) => x.id),
    })),
    practiceDates: (await listPractices(db, userId)).map((p) => p.date),
    conceptReviewDates: (await listConceptReviews(db, userId)).map((r) => r.date),
    stageEvents: (await listAllStageEvents(db, userId)).map((e) => ({
      date: todayFor(settings.timeZone, e.at),
      fromStage: e.fromStage,
      toStage: e.toStage,
    })),
    interviewDates: (await listInterviews(db, userId)).map((i) => i.scheduledDate),
  });
  return {
    weekStart: monday,
    weekEnd: sunday,
    summary,
    reflection: await getReflection(db, userId, monday),
  };
}
