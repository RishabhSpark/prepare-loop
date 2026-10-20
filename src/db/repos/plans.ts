import { and, asc, desc, eq, gte, inArray, lt, lte, max, ne } from "drizzle-orm";
import { z } from "zod";
import type { ISODate } from "@/core/dates";
import { backlogRanks } from "@/core/lists";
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
import { followedListQuestions, inFollowedScope } from "./lists";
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
export async function plannerData(
  db: Db,
  userId: string,
  settings: UserSettings,
  today: ISODate,
  extras: PlannerExtras = {},
): Promise<Omit<PlannerInput, "budgetMinutes" | "carryOver" | "keep">> {
  // Not-yet-started problems only count when they're the user's own or from a followed list.
  const all = await listProblems(db, userId);
  const inScope = new Set(
    (
      await inFollowedScope(
        db,
        userId,
        all.filter((p) => p.status === "backlog"),
      )
    ).map((p) => p.id),
  );
  const problems = all.filter((p) => p.status !== "backlog" || inScope.has(p.id));
  const backlogRank = backlogRanks(
    problems.map((p) => ({ ...p, createdAt: p.createdAt.getTime() })),
    await followedListQuestions(db, userId),
  );
  const lastPractice =
    (
      await db
        .select({ value: max(sdPractices.date) })
        .from(sdPractices)
        .where(eq(sdPractices.userId, userId))
    )[0]?.value ?? null;
  const lastReview =
    (
      await db
        .select({ value: max(sdConceptReviews.date) })
        .from(sdConceptReviews)
        .where(eq(sdConceptReviews.userId, userId))
    )[0]?.value ?? null;

  return {
    today,
    durations: settings.taskDurations,
    dailyNewProblemGoal: settings.dailyNewProblemGoal,
    interviewPrepWindowDays: settings.interviewPrepWindowDays,
    sdGapDays: settings.sdGapDays,
    interviews: (await listInterviews(db, userId))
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
      // Bumped problems first, then followed lists in order, then oldest first.
      backlogOrder: backlogRank.get(p.id)!,
    })),
    patterns: (await listPatterns(db, userId)).map((p) => ({
      id: p.id,
      name: p.name,
      sortOrder: p.sortOrder,
      studyStatus: p.studyStatus,
    })),
    attempts: await db
      .select({ problemId: attempts.problemId, result: attempts.result, date: attempts.date })
      .from(attempts)
      .where(eq(attempts.userId, userId)),
    followUps: (await listApplications(db, userId)).map((a) => ({
      id: a.id,
      companyName: a.companyName,
      role: a.role,
      stage: a.stage,
      nextFollowUpDate: a.nextFollowUpDate,
    })),
    concepts: (await listConcepts(db, userId)).map((c) => ({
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

export async function getPlan(
  db: DbOrTx,
  userId: string,
  date: ISODate,
): Promise<PlanWithItems | null> {
  const plan = (
    await db
      .select()
      .from(dailyPlans)
      .where(and(eq(dailyPlans.userId, userId), eq(dailyPlans.date, date)))
  )[0];
  if (!plan) return null;
  const items = await db
    .select()
    .from(dailyPlanItems)
    .where(eq(dailyPlanItems.planId, plan.id))
    .orderBy(asc(dailyPlanItems.priority), asc(dailyPlanItems.sortOrder));
  return { ...plan, items };
}

/** Unfinished or skipped tasks from the most recent plan before `date`. */
async function carryOverFrom(db: DbOrTx, userId: string, date: ISODate) {
  const previous = (
    await db
      .select({ id: dailyPlans.id })
      .from(dailyPlans)
      .where(and(eq(dailyPlans.userId, userId), lt(dailyPlans.date, date)))
      .orderBy(desc(dailyPlans.date))
  )[0];
  if (!previous) return [];
  return await db
    .select({ kind: dailyPlanItems.kind, refId: dailyPlanItems.refId })
    .from(dailyPlanItems)
    .where(and(eq(dailyPlanItems.planId, previous.id), ne(dailyPlanItems.status, "done")))
    .orderBy(asc(dailyPlanItems.sortOrder));
}

async function insertTasks(
  db: DbOrTx,
  userId: string,
  planId: string,
  input: PlannerInput,
  startOrder: number,
) {
  const plan = generatePlan(input);
  if (plan.tasks.length === 0) return;
  await db.insert(dailyPlanItems).values(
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
  );
}

/**
 * Today's plan, generated and saved on first request so it doesn't reshuffle on refresh.
 */
export async function getOrCreatePlan(
  db: Db,
  userId: string,
  settings: UserSettings,
  today: ISODate,
  extras: PlannerExtras = {},
): Promise<PlanWithItems> {
  const existing = await getPlan(db, userId, today);
  if (existing) return existing;
  const data = await plannerData(db, userId, settings, today, extras);
  await db.transaction(async (tx) => {
    const budgetMinutes = minutesForDate(settings, today);
    const plan = (
      await tx
        .insert(dailyPlans)
        .values({ userId, date: today, budgetMinutes, generatedAt: new Date() })
        .onConflictDoNothing()
        .returning()
    )[0];
    if (!plan) return; // created concurrently
    await insertTasks(
      tx,
      userId,
      plan.id,
      { ...data, budgetMinutes, carryOver: await carryOverFrom(tx, userId, today), keep: [] },
      0,
    );
  });
  return (await getPlan(db, userId, today))!;
}

/**
 * Rebuilds today's pending tasks from current data, keeping done and skipped ones.
 * Optionally changes today's time budget.
 */
export async function regeneratePlan(
  db: Db,
  userId: string,
  settings: UserSettings,
  today: ISODate,
  { budgetMinutes, extras = {} }: { budgetMinutes?: number; extras?: PlannerExtras } = {},
): Promise<PlanWithItems> {
  const plan = await getOrCreatePlan(db, userId, settings, today, extras);
  const budget = z
    .int()
    .min(0)
    .max(24 * 60)
    .parse(budgetMinutes ?? plan.budgetMinutes);
  const data = await plannerData(db, userId, settings, today, extras);
  await db.transaction(async (tx) => {
    const kept = plan.items.filter((i) => i.status !== "pending");
    const carryOver = [
      ...(await carryOverFrom(tx, userId, today)),
      // Keep the boost for tasks that were carried into today's plan.
      ...plan.items
        .filter((i) => i.status === "pending" && i.carriedOver)
        .map((i) => ({ kind: i.kind, refId: i.refId })),
    ];
    await tx
      .delete(dailyPlanItems)
      .where(and(eq(dailyPlanItems.planId, plan.id), eq(dailyPlanItems.status, "pending")));
    await tx
      .update(dailyPlans)
      .set({ budgetMinutes: budget, generatedAt: new Date(), updatedAt: new Date() })
      .where(eq(dailyPlans.id, plan.id));
    await insertTasks(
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
  return (await getPlan(db, userId, today))!;
}

/** Marks a task done (optionally with the minutes it really took), skipped, or pending again. */
export async function setPlanItemStatus(
  db: Db,
  userId: string,
  itemId: string,
  status: PlanItemStatus,
  actualMinutes?: number | null,
): Promise<PlanItem> {
  const minutes = z
    .int()
    .min(0)
    .max(24 * 60)
    .nullable()
    .optional()
    .parse(actualMinutes);
  const row = (
    await db
      .update(dailyPlanItems)
      .set({
        status: z.enum(PLAN_ITEM_STATUSES).parse(status),
        completedAt: status === "done" ? new Date() : null,
        actualMinutes: status === "done" ? (minutes ?? null) : null,
        updatedAt: new Date(),
      })
      .where(and(eq(dailyPlanItems.id, itemId), eq(dailyPlanItems.userId, userId)))
      .returning()
  )[0];
  if (!row) throw new NotFoundError("Task");
  if (status === "done" && row.kind === "pattern_study" && row.refId) {
    // Studying a pattern moves it from "not started" to "studying".
    await db
      .update(patterns)
      .set({ studyStatus: "studying", updatedAt: new Date() })
      .where(
        and(
          eq(patterns.id, row.refId),
          eq(patterns.userId, userId),
          eq(patterns.studyStatus, "not_started"),
        ),
      );
  }
  return row;
}

/**
 * Marks today's pending task(s) for this action done — called when the user logs the
 * attempt, review, practice or follow-up the task was about.
 */
export async function completeMatchingTasks(
  db: Db,
  userId: string,
  today: ISODate,
  kinds: PlanTaskKind[],
  refId: string | null,
  actualMinutes: number | null = null,
): Promise<number> {
  const plan = await getPlan(db, userId, today);
  if (!plan) return 0;
  const matches = plan.items.filter(
    (i) =>
      i.status === "pending" && kinds.includes(i.kind) && (refId === null || i.refId === refId),
  );
  for (const item of matches) await setPlanItemStatus(db, userId, item.id, "done", actualMinutes);
  return matches.length;
}

export type PlanItemWithDate = PlanItem & { date: ISODate };

/** Plan items for dates in [from, to]. */
export async function listPlanItems(
  db: Db,
  userId: string,
  from: ISODate,
  to: ISODate,
): Promise<PlanItemWithDate[]> {
  const plans = await db
    .select({ id: dailyPlans.id, date: dailyPlans.date })
    .from(dailyPlans)
    .where(
      and(eq(dailyPlans.userId, userId), gte(dailyPlans.date, from), lte(dailyPlans.date, to)),
    );
  if (plans.length === 0) return [];
  const dateOf = new Map(plans.map((p) => [p.id, p.date]));
  return (
    await db
      .select()
      .from(dailyPlanItems)
      .where(inArray(dailyPlanItems.planId, [...dateOf.keys()]))
      .orderBy(asc(dailyPlanItems.sortOrder))
  ).map((i) => ({ ...i, date: dateOf.get(i.planId)! }));
}

/** Dates with at least one completed plan task (what the streak counts). */
export async function activeDates(db: Db, userId: string): Promise<ISODate[]> {
  return (
    await db
      .selectDistinct({ date: dailyPlans.date })
      .from(dailyPlans)
      .innerJoin(dailyPlanItems, eq(dailyPlanItems.planId, dailyPlans.id))
      .where(and(eq(dailyPlans.userId, userId), eq(dailyPlanItems.status, "done")))
  ).map((r) => r.date);
}
