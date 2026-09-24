import { and, asc, desc, eq, gte, inArray, lt, lte, max, ne } from "drizzle-orm";
import { z } from "zod";
import type { ISODate } from "@/core/dates";
import { generatePlan, type PlanTaskKind, type PlannerInput } from "@/core/planner";
import { minutesForDate, type UserSettings } from "@/core/settings";
import type { Db } from "../client";
import {
  PLAN_ITEM_STATUSES,
  attempts,
  dailyPlanItems,
  dailyPlans,
  patterns,
  sdConceptReviews,
  sdPractices,
} from "../schema";
import { listApplications } from "./applications";
import { NotFoundError } from "./errors";
import { listInterviews } from "./interviews";
import { listPatterns } from "./patterns";
import { listProblems } from "./problems";
import { listConcepts } from "./sd-concepts";

export type DailyPlan = typeof dailyPlans.$inferSelect;
export type PlanItem = typeof dailyPlanItems.$inferSelect;
export type PlanItemStatus = (typeof PLAN_ITEM_STATUSES)[number];
export type PlanWithItems = DailyPlan & { items: PlanItem[] };

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type DbOrTx = Db | Tx;

/** Optional extra planner data supplied by later features (e.g. behavioral stories). */
export type PlannerExtras = Pick<PlannerInput, "stories"> & {
  storyIdsByInterview?: Map<string, string[]>;
};

/** Collects everything the planner needs for `userId` on `today`. */
export function plannerData(
  db: Db,
  userId: string,
  settings: UserSettings,
  today: ISODate,
  extras: PlannerExtras = {},
): Omit<PlannerInput, "budgetMinutes" | "carryOver" | "keep"> {
  const problems = listProblems(db, userId);
  const lastPractice =
    db
      .select({ value: max(sdPractices.date) })
      .from(sdPractices)
      .where(eq(sdPractices.userId, userId))
      .get()?.value ?? null;
  const lastReview =
    db
      .select({ value: max(sdConceptReviews.date) })
      .from(sdConceptReviews)
      .where(eq(sdConceptReviews.userId, userId))
      .get()?.value ?? null;

  return {
    today,
    durations: settings.taskDurations,
    dailyNewProblemGoal: settings.dailyNewProblemGoal,
    interviewPrepWindowDays: settings.interviewPrepWindowDays,
    sdGapDays: settings.sdGapDays,
    interviews: listInterviews(db, userId)
      .filter((i) => i.scheduledDate >= today)
      .map((i) => ({
        id: i.id,
        companyName: i.companyName,
        roundType: i.roundType,
        scheduledDate: i.scheduledDate,
        scheduledTime: i.scheduledTime,
        focusPatternIds: i.patterns.map((p) => p.id),
        storyIds: extras.storyIdsByInterview?.get(i.id) ?? [],
      })),
    problems: problems.map((p) => ({
      id: p.id,
      title: p.title,
      difficulty: p.difficulty,
      status: p.status,
      nextReviewDate: p.nextReviewDate,
      consecutiveClean: p.consecutiveClean,
      patternIds: p.patterns.map((x) => x.id),
      // Oldest first, unless the user bumped a problem's backlog priority.
      backlogOrder: p.createdAt.getTime() - p.backlogPriority * 1e12,
    })),
    patterns: listPatterns(db, userId).map((p) => ({
      id: p.id,
      name: p.name,
      sortOrder: p.sortOrder,
      studyStatus: p.studyStatus,
    })),
    attempts: db
      .select({ problemId: attempts.problemId, result: attempts.result, date: attempts.date })
      .from(attempts)
      .where(eq(attempts.userId, userId))
      .all(),
    followUps: listApplications(db, userId).map((a) => ({
      id: a.id,
      companyName: a.companyName,
      role: a.role,
      stage: a.stage,
      nextFollowUpDate: a.nextFollowUpDate,
    })),
    concepts: listConcepts(db, userId).map((c) => ({
      id: c.id,
      name: c.name,
      confidence: c.confidence,
      lastReviewedDate: c.lastReviewedDate,
    })),
    stories: extras.stories ?? [],
    lastSdPracticeDate: lastPractice,
    lastConceptReviewDate: lastReview,
  };
}

export function getPlan(db: DbOrTx, userId: string, date: ISODate): PlanWithItems | null {
  const plan = db
    .select()
    .from(dailyPlans)
    .where(and(eq(dailyPlans.userId, userId), eq(dailyPlans.date, date)))
    .get();
  if (!plan) return null;
  const items = db
    .select()
    .from(dailyPlanItems)
    .where(eq(dailyPlanItems.planId, plan.id))
    .orderBy(asc(dailyPlanItems.priority), asc(dailyPlanItems.sortOrder))
    .all();
  return { ...plan, items };
}

/** Unfinished or skipped tasks from the most recent plan before `date`. */
function carryOverFrom(db: DbOrTx, userId: string, date: ISODate) {
  const previous = db
    .select({ id: dailyPlans.id })
    .from(dailyPlans)
    .where(and(eq(dailyPlans.userId, userId), lt(dailyPlans.date, date)))
    .orderBy(desc(dailyPlans.date))
    .get();
  if (!previous) return [];
  return db
    .select({ kind: dailyPlanItems.kind, refId: dailyPlanItems.refId })
    .from(dailyPlanItems)
    .where(and(eq(dailyPlanItems.planId, previous.id), ne(dailyPlanItems.status, "done")))
    .orderBy(asc(dailyPlanItems.sortOrder))
    .all();
}

function insertTasks(
  db: DbOrTx,
  userId: string,
  planId: string,
  input: PlannerInput,
  startOrder: number,
) {
  const plan = generatePlan(input);
  if (plan.tasks.length === 0) return;
  db.insert(dailyPlanItems)
    .values(
      plan.tasks.map((t, i) => ({
        userId,
        planId,
        kind: t.kind,
        refId: t.refId,
        title: t.title,
        detail: t.detail,
        suggestions: t.suggestions,
        estMinutes: t.estMinutes,
        priority: t.priority,
        sortOrder: startOrder + i,
        isOverflow: t.overflow,
        carriedOver: t.carriedOver,
      })),
    )
    .run();
}

/**
 * Today's plan, generated and saved on first request so it doesn't reshuffle on refresh.
 */
export function getOrCreatePlan(
  db: Db,
  userId: string,
  settings: UserSettings,
  today: ISODate,
  extras: PlannerExtras = {},
): PlanWithItems {
  const existing = getPlan(db, userId, today);
  if (existing) return existing;
  const data = plannerData(db, userId, settings, today, extras);
  db.transaction((tx) => {
    const budgetMinutes = minutesForDate(settings, today);
    const plan = tx
      .insert(dailyPlans)
      .values({ userId, date: today, budgetMinutes, generatedAt: new Date() })
      .onConflictDoNothing()
      .returning()
      .get();
    if (!plan) return; // created concurrently
    insertTasks(
      tx,
      userId,
      plan.id,
      { ...data, budgetMinutes, carryOver: carryOverFrom(tx, userId, today), keep: [] },
      0,
    );
  });
  return getPlan(db, userId, today)!;
}

/**
 * Rebuilds today's pending tasks from current data, keeping done and skipped ones.
 * Optionally changes today's time budget.
 */
export function regeneratePlan(
  db: Db,
  userId: string,
  settings: UserSettings,
  today: ISODate,
  { budgetMinutes, extras = {} }: { budgetMinutes?: number; extras?: PlannerExtras } = {},
): PlanWithItems {
  const plan = getOrCreatePlan(db, userId, settings, today, extras);
  const budget = z
    .int()
    .min(0)
    .max(24 * 60)
    .parse(budgetMinutes ?? plan.budgetMinutes);
  const data = plannerData(db, userId, settings, today, extras);
  db.transaction((tx) => {
    const kept = plan.items.filter((i) => i.status !== "pending");
    const carryOver = [
      ...carryOverFrom(tx, userId, today),
      // Keep the boost for tasks that were carried into today's plan.
      ...plan.items
        .filter((i) => i.status === "pending" && i.carriedOver)
        .map((i) => ({ kind: i.kind, refId: i.refId })),
    ];
    tx.delete(dailyPlanItems)
      .where(and(eq(dailyPlanItems.planId, plan.id), eq(dailyPlanItems.status, "pending")))
      .run();
    tx.update(dailyPlans)
      .set({ budgetMinutes: budget, generatedAt: new Date(), updatedAt: new Date() })
      .where(eq(dailyPlans.id, plan.id))
      .run();
    insertTasks(
      tx,
      userId,
      plan.id,
      {
        ...data,
        budgetMinutes: budget,
        carryOver,
        keep: kept.map((i) => ({
          kind: i.kind,
          refId: i.refId,
          estMinutes: i.estMinutes,
          status: i.status as "done" | "skipped",
        })),
      },
      Math.max(-1, ...kept.map((i) => i.sortOrder)) + 1,
    );
  });
  return getPlan(db, userId, today)!;
}

/** Marks a task done (optionally with the minutes it really took), skipped, or pending again. */
export function setPlanItemStatus(
  db: Db,
  userId: string,
  itemId: string,
  status: PlanItemStatus,
  actualMinutes?: number | null,
): PlanItem {
  const minutes = z
    .int()
    .min(0)
    .max(24 * 60)
    .nullable()
    .optional()
    .parse(actualMinutes);
  const row = db
    .update(dailyPlanItems)
    .set({
      status: z.enum(PLAN_ITEM_STATUSES).parse(status),
      completedAt: status === "done" ? new Date() : null,
      actualMinutes: status === "done" ? (minutes ?? null) : null,
      updatedAt: new Date(),
    })
    .where(and(eq(dailyPlanItems.id, itemId), eq(dailyPlanItems.userId, userId)))
    .returning()
    .get();
  if (!row) throw new NotFoundError("Task");
  if (status === "done" && row.kind === "pattern_study" && row.refId) {
    // Studying a pattern moves it from "not started" to "studying".
    db.update(patterns)
      .set({ studyStatus: "studying", updatedAt: new Date() })
      .where(
        and(
          eq(patterns.id, row.refId),
          eq(patterns.userId, userId),
          eq(patterns.studyStatus, "not_started"),
        ),
      )
      .run();
  }
  return row;
}

/**
 * Marks today's pending task(s) for this action done — called when the user logs the
 * attempt, review, practice or follow-up the task was about.
 */
export function completeMatchingTasks(
  db: Db,
  userId: string,
  today: ISODate,
  kinds: PlanTaskKind[],
  refId: string | null,
  actualMinutes: number | null = null,
) {
  const plan = getPlan(db, userId, today);
  if (!plan) return;
  const matches = plan.items.filter(
    (i) =>
      i.status === "pending" && kinds.includes(i.kind) && (refId === null || i.refId === refId),
  );
  for (const item of matches) setPlanItemStatus(db, userId, item.id, "done", actualMinutes);
}

export type PlanItemWithDate = PlanItem & { date: ISODate };

/** Plan items for dates in [from, to]. */
export function listPlanItems(
  db: Db,
  userId: string,
  from: ISODate,
  to: ISODate,
): PlanItemWithDate[] {
  const plans = db
    .select({ id: dailyPlans.id, date: dailyPlans.date })
    .from(dailyPlans)
    .where(and(eq(dailyPlans.userId, userId), gte(dailyPlans.date, from), lte(dailyPlans.date, to)))
    .all();
  if (plans.length === 0) return [];
  const dateOf = new Map(plans.map((p) => [p.id, p.date]));
  return db
    .select()
    .from(dailyPlanItems)
    .where(inArray(dailyPlanItems.planId, [...dateOf.keys()]))
    .orderBy(asc(dailyPlanItems.sortOrder))
    .all()
    .map((i) => ({ ...i, date: dateOf.get(i.planId)! }));
}

/** Dates with at least one completed plan task (what the streak counts). */
export function activeDates(db: Db, userId: string): ISODate[] {
  return db
    .selectDistinct({ date: dailyPlans.date })
    .from(dailyPlans)
    .innerJoin(dailyPlanItems, eq(dailyPlanItems.planId, dailyPlans.id))
    .where(and(eq(dailyPlans.userId, userId), eq(dailyPlanItems.status, "done")))
    .all()
    .map((r) => r.date);
}
