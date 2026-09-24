import { and, asc, eq, max, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "../client";
import {
  PATTERN_STUDY_STATUSES,
  patterns,
  problemPatterns,
  type PatternStudyStatus,
} from "../schema";
import { NotFoundError, ValidationError, isUniqueViolation } from "./errors";

export const patternNameSchema = z
  .string()
  .trim()
  .min(1, "Name is required")
  .max(60, "Keep the name under 60 characters");

export const patternStudyStatusSchema = z.enum(PATTERN_STUDY_STATUSES);

export type PatternWithCount = typeof patterns.$inferSelect & { problemCount: number };

export function listPatterns(db: Db, userId: string): PatternWithCount[] {
  return db
    .select({
      id: patterns.id,
      userId: patterns.userId,
      name: patterns.name,
      sortOrder: patterns.sortOrder,
      studyStatus: patterns.studyStatus,
      notes: patterns.notes,
      createdAt: patterns.createdAt,
      updatedAt: patterns.updatedAt,
      problemCount: sql<number>`count(${problemPatterns.problemId})`,
    })
    .from(patterns)
    .leftJoin(problemPatterns, eq(problemPatterns.patternId, patterns.id))
    .where(eq(patterns.userId, userId))
    .groupBy(patterns.id)
    .orderBy(asc(patterns.sortOrder), asc(patterns.createdAt))
    .all();
}

function withUniqueName<T>(name: string, fn: () => T): T {
  try {
    return fn();
  } catch (error) {
    if (isUniqueViolation(error))
      throw new ValidationError(`You already have a pattern named "${name}"`);
    throw error;
  }
}

export function createPattern(db: Db, userId: string, rawName: string) {
  const name = patternNameSchema.parse(rawName);
  const last = db
    .select({ value: max(patterns.sortOrder) })
    .from(patterns)
    .where(eq(patterns.userId, userId))
    .get();
  const sortOrder = (last?.value ?? -1) + 1;
  return withUniqueName(name, () =>
    db.insert(patterns).values({ userId, name, sortOrder }).returning().get(),
  );
}

function updateOwned(
  db: Db,
  userId: string,
  id: string,
  values: Partial<typeof patterns.$inferInsert>,
) {
  const row = db
    .update(patterns)
    .set({ ...values, updatedAt: new Date() })
    .where(and(eq(patterns.id, id), eq(patterns.userId, userId)))
    .returning()
    .get();
  if (!row) throw new NotFoundError("Pattern");
  return row;
}

export function renamePattern(db: Db, userId: string, id: string, rawName: string) {
  const name = patternNameSchema.parse(rawName);
  return withUniqueName(name, () => updateOwned(db, userId, id, { name }));
}

export function setPatternStudyStatus(
  db: Db,
  userId: string,
  id: string,
  status: PatternStudyStatus,
) {
  return updateOwned(db, userId, id, { studyStatus: patternStudyStatusSchema.parse(status) });
}

/** Deletes the pattern; problems keep existing but lose this tag. */
export function deletePattern(db: Db, userId: string, id: string) {
  const row = db
    .delete(patterns)
    .where(and(eq(patterns.id, id), eq(patterns.userId, userId)))
    .returning({ id: patterns.id })
    .get();
  if (!row) throw new NotFoundError("Pattern");
}

/** Moves a pattern `delta` places (negative = earlier) within the user's ordering. */
export function movePattern(db: Db, userId: string, id: string, delta: number) {
  const ordered = db
    .select({ id: patterns.id })
    .from(patterns)
    .where(eq(patterns.userId, userId))
    .orderBy(asc(patterns.sortOrder), asc(patterns.createdAt))
    .all()
    .map((p) => p.id);
  const from = ordered.indexOf(id);
  if (from === -1) throw new NotFoundError("Pattern");
  const to = Math.max(0, Math.min(ordered.length - 1, from + delta));
  if (to === from) return;
  ordered.splice(to, 0, ...ordered.splice(from, 1));
  db.transaction((tx) => {
    ordered.forEach((patternId, index) => {
      tx.update(patterns)
        .set({ sortOrder: index })
        .where(and(eq(patterns.id, patternId), eq(patterns.userId, userId)))
        .run();
    });
  });
}
