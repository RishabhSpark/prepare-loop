import { and, asc, desc, eq, max } from "drizzle-orm";
import { z } from "zod";
import { isISODate, type ISODate } from "@/core/dates";
import {
  applyAttempt,
  replaySchedule,
  unmaster,
  type HistoryEvent,
  type ScheduleState,
  type SchedulingConfig,
} from "@/core/scheduling";
import type { Db } from "../client";
import { ATTEMPT_RESULTS, attempts, problems } from "../schema";
import { NotFoundError, ValidationError } from "./errors";

export type Attempt = typeof attempts.$inferSelect;

export type ScheduleContext = { today: ISODate; config: SchedulingConfig };

export function attemptInputSchema(today: ISODate) {
  return z.object({
    date: z
      .string()
      .refine(isISODate, "Use a valid date")
      .refine((d) => d <= today, "An attempt can't be in the future"),
    result: z.enum(ATTEMPT_RESULTS, { error: "Pick a result" }),
    minutes: z
      .int("Minutes must be a whole number")
      .min(0)
      .max(24 * 60)
      .nullable()
      .default(null),
    notes: z.string().max(20_000).default(""),
  });
}
export type AttemptInput = z.input<ReturnType<typeof attemptInputSchema>>;

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type DbOrTx = Db | Tx;

async function ownedProblem(db: DbOrTx, userId: string, problemId: string) {
  const row = (
    await db
      .select()
      .from(problems)
      .where(and(eq(problems.id, problemId), eq(problems.userId, userId)))
  )[0];
  if (!row) throw new NotFoundError("Problem");
  return row;
}

async function lastAttemptDate(db: DbOrTx, problemId: string): Promise<ISODate | null> {
  return (
    (
      await db
        .select({ value: max(attempts.date) })
        .from(attempts)
        .where(eq(attempts.problemId, problemId))
    )[0]?.value ?? null
  );
}

async function writeSchedule(db: DbOrTx, problemId: string, s: ScheduleState) {
  await db
    .update(problems)
    .set({
      status: s.status,
      nextReviewDate: s.nextReviewDate,
      intervalStep: s.intervalStep,
      consecutiveClean: s.consecutiveClean,
      lastIntervalDays: s.lastIntervalDays,
      masteredAt: s.masteredAt,
      updatedAt: new Date(),
    })
    .where(eq(problems.id, problemId));
}

/** Rebuilds a problem's schedule from its whole history using the current settings. */
async function recompute(db: DbOrTx, problemId: string, config: SchedulingConfig) {
  const problem = (await db.select().from(problems).where(eq(problems.id, problemId)))[0]!;
  const history: HistoryEvent[] = (
    await db
      .select({ date: attempts.date, result: attempts.result, createdAt: attempts.createdAt })
      .from(attempts)
      .where(eq(attempts.problemId, problemId))
      .orderBy(asc(attempts.createdAt))
  ).map((a) => ({
    kind: "attempt",
    date: a.date,
    result: a.result,
    order: a.createdAt.getTime(),
  }));
  if (problem.unmasteredOn && problem.unmasteredAt) {
    history.push({
      kind: "unmaster",
      date: problem.unmasteredOn,
      order: problem.unmasteredAt.getTime(),
    });
  }
  await writeSchedule(db, problemId, replaySchedule(history, config));
}

export async function listAttempts(db: Db, userId: string, problemId: string): Promise<Attempt[]> {
  return await db
    .select()
    .from(attempts)
    .where(and(eq(attempts.problemId, problemId), eq(attempts.userId, userId)))
    .orderBy(desc(attempts.date), desc(attempts.createdAt));
}

/**
 * Logs an attempt and updates the problem's schedule. An attempt dated on or after the
 * latest one is applied to the current schedule (so a changed ladder only affects the
 * future); a back-dated one replays the whole history.
 */
export async function logAttempt(
  db: Db,
  userId: string,
  problemId: string,
  raw: AttemptInput,
  { today, config }: ScheduleContext,
): Promise<Attempt> {
  const input = attemptInputSchema(today).parse(raw);
  return await db.transaction(async (tx) => {
    const problem = await ownedProblem(tx, userId, problemId);
    const previous = await lastAttemptDate(tx, problemId);
    const attempt = (
      await tx
        .insert(attempts)
        .values({ userId, problemId, ...input })
        .returning()
    )[0];
    if (previous !== null && input.date < previous) {
      await recompute(tx, problemId, config);
    } else {
      const current: ScheduleState = {
        status: problem.status,
        nextReviewDate: problem.nextReviewDate,
        intervalStep: problem.intervalStep,
        consecutiveClean: problem.consecutiveClean,
        lastIntervalDays: problem.lastIntervalDays,
        masteredAt: problem.masteredAt,
        lastAttemptDate: previous,
      };
      await writeSchedule(tx, problemId, applyAttempt(current, input, config));
    }
    return attempt;
  });
}

async function ownedAttempt(db: DbOrTx, userId: string, attemptId: string) {
  const row = (
    await db
      .select()
      .from(attempts)
      .where(and(eq(attempts.id, attemptId), eq(attempts.userId, userId)))
  )[0];
  if (!row) throw new NotFoundError("Attempt");
  return row;
}

/** Edits an attempt; the problem's schedule is rebuilt from its history. */
export async function updateAttempt(
  db: Db,
  userId: string,
  attemptId: string,
  raw: AttemptInput,
  { today, config }: ScheduleContext,
): Promise<Attempt> {
  const input = attemptInputSchema(today).parse(raw);
  return await db.transaction(async (tx) => {
    const existing = await ownedAttempt(tx, userId, attemptId);
    const row = (
      await tx
        .update(attempts)
        .set({ ...input, updatedAt: new Date() })
        .where(eq(attempts.id, attemptId))
        .returning()
    )[0];
    await recompute(tx, existing.problemId, config);
    return row;
  });
}

/** Deletes an attempt; the problem's schedule is rebuilt from what's left. */
export async function deleteAttempt(
  db: Db,
  userId: string,
  attemptId: string,
  { config }: Pick<ScheduleContext, "config">,
) {
  await db.transaction(async (tx) => {
    const existing = await ownedAttempt(tx, userId, attemptId);
    await tx.delete(attempts).where(eq(attempts.id, attemptId));
    await recompute(tx, existing.problemId, config);
  });
}

/** Takes a mastered problem back into the regular revision queue, due today. */
export async function unmasterProblem(db: Db, userId: string, problemId: string, today: ISODate) {
  await db.transaction(async (tx) => {
    const problem = await ownedProblem(tx, userId, problemId);
    if (problem.status !== "mastered") throw new ValidationError("This problem isn't mastered");
    const next = unmaster(
      {
        status: problem.status,
        nextReviewDate: problem.nextReviewDate,
        intervalStep: problem.intervalStep,
        consecutiveClean: problem.consecutiveClean,
        lastIntervalDays: problem.lastIntervalDays,
        masteredAt: problem.masteredAt,
        lastAttemptDate: null,
      },
      today,
    );
    await writeSchedule(tx, problemId, next);
    await tx
      .update(problems)
      .set({ unmasteredOn: today, unmasteredAt: new Date() })
      .where(eq(problems.id, problemId));
  });
}

/** Every attempt the user has logged (for stats). */
export async function listAllAttempts(db: Db, userId: string) {
  return await db
    .select({ problemId: attempts.problemId, result: attempts.result, date: attempts.date })
    .from(attempts)
    .where(eq(attempts.userId, userId));
}
