import { and, asc, eq, max, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "../client";
import { isCompleted } from "@/core/lists";
import {
  PATTERN_STUDY_STATUSES,
  patterns,
  problemPatterns,
  problems,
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

export async function listPatterns(db: Db, userId: string): Promise<PatternWithCount[]> {
  return await db
    .select({
      id: patterns.id,
      userId: patterns.userId,
      name: patterns.name,
      sortOrder: patterns.sortOrder,
      studyStatus: patterns.studyStatus,
      notes: patterns.notes,
      createdAt: patterns.createdAt,
      updatedAt: patterns.updatedAt,
      problemCount: sql<number>`count(${problemPatterns.problemId})`.mapWith(Number),
    })
    .from(patterns)
    .leftJoin(problemPatterns, eq(problemPatterns.patternId, patterns.id))
    .where(eq(patterns.userId, userId))
    .groupBy(patterns.id)
    .orderBy(asc(patterns.sortOrder), asc(patterns.createdAt));
}

async function withUniqueName<T>(name: string, fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    if (isUniqueViolation(error))
      throw new ValidationError(`You already have a pattern named "${name}"`);
    throw error;
  }
}

export async function createPattern(db: Db, userId: string, rawName: string) {
  const name = patternNameSchema.parse(rawName);
  const last = (
    await db
      .select({ value: max(patterns.sortOrder) })
      .from(patterns)
      .where(eq(patterns.userId, userId))
  )[0];
  const sortOrder = (last?.value ?? -1) + 1;
  return await withUniqueName(
    name,
    async () => (await db.insert(patterns).values({ userId, name, sortOrder }).returning())[0],
  );
}

async function updateOwned(
  db: Db,
  userId: string,
  id: string,
  values: Partial<typeof patterns.$inferInsert>,
) {
  const row = (
    await db
      .update(patterns)
      .set({ ...values, updatedAt: new Date() })
      .where(and(eq(patterns.id, id), eq(patterns.userId, userId)))
      .returning()
  )[0];
  if (!row) throw new NotFoundError("Pattern");
  return row;
}

export async function renamePattern(db: Db, userId: string, id: string, rawName: string) {
  const name = patternNameSchema.parse(rawName);
  return await withUniqueName(name, async () => await updateOwned(db, userId, id, { name }));
}

export async function setPatternStudyStatus(
  db: Db,
  userId: string,
  id: string,
  status: PatternStudyStatus,
) {
  return await updateOwned(db, userId, id, { studyStatus: patternStudyStatusSchema.parse(status) });
}

/** Deletes the pattern; problems keep existing but lose this tag. */
export async function deletePattern(db: Db, userId: string, id: string) {
  const row = (
    await db
      .delete(patterns)
      .where(and(eq(patterns.id, id), eq(patterns.userId, userId)))
      .returning({ id: patterns.id })
  )[0];
  if (!row) throw new NotFoundError("Pattern");
}

/** Moves a pattern `delta` places (negative = earlier) within the user's ordering. */
export async function movePattern(db: Db, userId: string, id: string, delta: number) {
  const ordered = (
    await db
      .select({ id: patterns.id })
      .from(patterns)
      .where(eq(patterns.userId, userId))
      .orderBy(asc(patterns.sortOrder), asc(patterns.createdAt))
  ).map((p) => p.id);
  const from = ordered.indexOf(id);
  if (from === -1) throw new NotFoundError("Pattern");
  const to = Math.max(0, Math.min(ordered.length - 1, from + delta));
  if (to === from) return;
  ordered.splice(to, 0, ...ordered.splice(from, 1));
  await db.transaction(async (tx) => {
    for (const [index, patternId] of ordered.entries()) {
      await tx
        .update(patterns)
        .set({ sortOrder: index })
        .where(and(eq(patterns.id, patternId), eq(patterns.userId, userId)));
    }
  });
}

export type PatternProgress = { total: number; completed: number };

/** Per pattern: how many of the user's problems it tags, and how many are solved (see core/lists). */
export async function patternProgress(
  db: Db,
  userId: string,
): Promise<Map<string, PatternProgress>> {
  const rows = await db
    .select({ patternId: problemPatterns.patternId, status: problems.status })
    .from(problemPatterns)
    .innerJoin(problems, eq(problems.id, problemPatterns.problemId))
    .where(eq(problems.userId, userId));
  const out = new Map<string, PatternProgress>();
  for (const { patternId, status } of rows) {
    const p = out.get(patternId) ?? { total: 0, completed: 0 };
    p.total++;
    if (isCompleted(status)) p.completed++;
    out.set(patternId, p);
  }
  return out;
}
