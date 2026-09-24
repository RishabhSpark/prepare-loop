import { and, asc, desc, eq, max, sql } from "drizzle-orm";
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

function ownedProblem(db: DbOrTx, userId: string, problemId: string) {
  const row = db
    .select()
    .from(problems)
    .where(and(eq(problems.id, problemId), eq(problems.userId, userId)))
    .get();
  if (!row) throw new NotFoundError("Problem");
  return row;
}

function lastAttemptDate(db: DbOrTx, problemId: string): ISODate | null {
  return (
    db
      .select({ value: max(attempts.date) })
      .from(attempts)
      .where(eq(attempts.problemId, problemId))
      .get()?.value ?? null
  );
}

function writeSchedule(db: DbOrTx, problemId: string, s: ScheduleState) {
  db.update(problems)
    .set({
      status: s.status,
      nextReviewDate: s.nextReviewDate,
      intervalStep: s.intervalStep,
      consecutiveClean: s.consecutiveClean,
      lastIntervalDays: s.lastIntervalDays,
      masteredAt: s.masteredAt,
      updatedAt: new Date(),
    })
    .where(eq(problems.id, problemId))
    .run();
}

/** Rebuilds a problem's schedule from its whole history using the current settings. */
function recompute(db: DbOrTx, problemId: string, config: SchedulingConfig) {
  const problem = db.select().from(problems).where(eq(problems.id, problemId)).get()!;
  const history: HistoryEvent[] = db
    .select({ date: attempts.date, result: attempts.result, createdAt: attempts.createdAt })
    .from(attempts)
    .where(eq(attempts.problemId, problemId))
    .orderBy(asc(attempts.createdAt), asc(sql`rowid`))
    .all()
    .map((a) => ({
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
  writeSchedule(db, problemId, replaySchedule(history, config));
}

export function listAttempts(db: Db, userId: string, problemId: string): Attempt[] {
  return db
    .select()
    .from(attempts)
    .where(and(eq(attempts.problemId, problemId), eq(attempts.userId, userId)))
    .orderBy(desc(attempts.date), desc(attempts.createdAt), desc(sql`rowid`))
    .all();
}

/**
 * Logs an attempt and updates the problem's schedule. An attempt dated on or after the
 * latest one is applied to the current schedule (so a changed ladder only affects the
 * future); a back-dated one replays the whole history.
 */
export function logAttempt(
  db: Db,
  userId: string,
  problemId: string,
  raw: AttemptInput,
  { today, config }: ScheduleContext,
): Attempt {
  const input = attemptInputSchema(today).parse(raw);
  return db.transaction((tx) => {
    const problem = ownedProblem(tx, userId, problemId);
    const previous = lastAttemptDate(tx, problemId);
    const attempt = tx
      .insert(attempts)
      .values({ userId, problemId, ...input })
      .returning()
      .get();
    if (previous !== null && input.date < previous) {
      recompute(tx, problemId, config);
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
      writeSchedule(tx, problemId, applyAttempt(current, input, config));
    }
    return attempt;
  });
}

function ownedAttempt(db: DbOrTx, userId: string, attemptId: string) {
  const row = db
    .select()
    .from(attempts)
    .where(and(eq(attempts.id, attemptId), eq(attempts.userId, userId)))
    .get();
  if (!row) throw new NotFoundError("Attempt");
  return row;
}

/** Edits an attempt; the problem's schedule is rebuilt from its history. */
export function updateAttempt(
  db: Db,
  userId: string,
  attemptId: string,
  raw: AttemptInput,
  { today, config }: ScheduleContext,
): Attempt {
  const input = attemptInputSchema(today).parse(raw);
  return db.transaction((tx) => {
    const existing = ownedAttempt(tx, userId, attemptId);
    const row = tx
      .update(attempts)
      .set({ ...input, updatedAt: new Date() })
      .where(eq(attempts.id, attemptId))
      .returning()
      .get();
    recompute(tx, existing.problemId, config);
    return row;
  });
}

/** Deletes an attempt; the problem's schedule is rebuilt from what's left. */
export function deleteAttempt(
  db: Db,
  userId: string,
  attemptId: string,
  { config }: Pick<ScheduleContext, "config">,
) {
  db.transaction((tx) => {
    const existing = ownedAttempt(tx, userId, attemptId);
    tx.delete(attempts).where(eq(attempts.id, attemptId)).run();
    recompute(tx, existing.problemId, config);
  });
}

/** Takes a mastered problem back into the regular revision queue, due today. */
export function unmasterProblem(db: Db, userId: string, problemId: string, today: ISODate) {
  db.transaction((tx) => {
    const problem = ownedProblem(tx, userId, problemId);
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
    writeSchedule(tx, problemId, next);
    tx.update(problems)
      .set({ unmasteredOn: today, unmasteredAt: new Date() })
      .where(eq(problems.id, problemId))
      .run();
  });
}

/** Every attempt the user has logged (for stats). */
export function listAllAttempts(db: Db, userId: string) {
  return db
    .select({ problemId: attempts.problemId, result: attempts.result, date: attempts.date })
    .from(attempts)
    .where(eq(attempts.userId, userId))
    .all();
}
