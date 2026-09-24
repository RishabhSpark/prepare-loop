import { and, asc, desc, eq, inArray, isNotNull, lte, ne, or, sql, type SQL } from "drizzle-orm";
import type { ISODate } from "@/core/dates";
import { dueQueue } from "@/core/scheduling";
import { dsaListRows, leetcodeUrl, type DsaListId } from "@/presets/dsa";
import { z } from "zod";
import type { Db } from "../client";
import {
  DIFFICULTIES,
  attempts,
  patterns,
  problemPatterns,
  problems,
  type Difficulty,
  type ProblemStatus,
} from "../schema";
import { NotFoundError, ValidationError } from "./errors";

export const problemInputSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200, "Title is too long"),
  url: z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : v))
    .pipe(z.url({ protocol: /^https?$/, error: "Use a full http(s) link" }).nullable()),
  difficulty: z.enum(DIFFICULTIES, { error: "Pick a difficulty" }),
  patternIds: z.array(z.string()).default([]),
  keyIdeaNotes: z.string().max(20_000).default(""),
});
export type ProblemInput = z.input<typeof problemInputSchema>;

export type ProblemFilters = {
  patternId?: string;
  difficulty?: Difficulty;
  status?: ProblemStatus;
  search?: string;
  /** Only problems due for review on or before this date. */
  dueOn?: ISODate;
  /** Only problems from this preset list, matched by LeetCode link or title. */
  listId?: DsaListId;
};

export type ProblemPatternRef = { id: string; name: string };
export type Problem = typeof problems.$inferSelect;
export type ProblemWithPatterns = Problem & { patterns: ProblemPatternRef[] };

async function assertOwnPatterns(db: Db, userId: string, patternIds: string[]) {
  const unique = [...new Set(patternIds)];
  if (unique.length === 0) return unique;
  const found = await db
    .select({ id: patterns.id })
    .from(patterns)
    .where(and(eq(patterns.userId, userId), inArray(patterns.id, unique)));
  if (found.length !== unique.length) throw new ValidationError("Unknown pattern selected");
  return unique;
}

async function patternsFor(
  db: Db,
  problemIds: string[],
): Promise<Map<string, ProblemPatternRef[]>> {
  const map = new Map<string, ProblemPatternRef[]>();
  if (problemIds.length === 0) return map;
  const rows = await db
    .select({ problemId: problemPatterns.problemId, id: patterns.id, name: patterns.name })
    .from(problemPatterns)
    .innerJoin(patterns, eq(patterns.id, problemPatterns.patternId))
    .where(inArray(problemPatterns.problemId, problemIds))
    .orderBy(asc(patterns.sortOrder));
  for (const { problemId, id, name } of rows) {
    const list = map.get(problemId) ?? [];
    list.push({ id, name });
    map.set(problemId, list);
  }
  return map;
}

function dueConditions(today: ISODate): SQL[] {
  return [
    ne(problems.status, "backlog"),
    isNotNull(problems.nextReviewDate),
    lte(problems.nextReviewDate, today),
  ];
}

export async function countDue(db: Db, userId: string, today: ISODate): Promise<number> {
  return (
    (
      await db
        .select({ n: sql<number>`count(*)`.mapWith(Number) })
        .from(problems)
        .where(and(eq(problems.userId, userId), ...dueConditions(today)))
    )[0]?.n ?? 0
  );
}

export type DueProblem = ProblemWithPatterns & {
  lastResult: (typeof attempts.$inferSelect)["result"] | null;
  lastAttemptDate: ISODate | null;
};

/** Problems due on `today`, in revision-queue order, with their latest attempt. */
export async function listDueProblems(
  db: Db,
  userId: string,
  today: ISODate,
): Promise<DueProblem[]> {
  const due = await listProblems(db, userId, { dueOn: today });
  const latest = new Map<string, { result: DueProblem["lastResult"]; date: ISODate }>();
  if (due.length > 0) {
    const rows = await db
      .select({ problemId: attempts.problemId, result: attempts.result, date: attempts.date })
      .from(attempts)
      .where(
        inArray(
          attempts.problemId,
          due.map((p) => p.id),
        ),
      )
      .orderBy(asc(attempts.date), asc(attempts.createdAt));
    for (const r of rows) latest.set(r.problemId, { result: r.result, date: r.date });
  }
  return dueQueue(
    due.map((p) => ({
      ...p,
      lastResult: latest.get(p.id)?.result ?? null,
      lastAttemptDate: latest.get(p.id)?.date ?? null,
    })),
    today,
  );
}

export async function createProblem(
  db: Db,
  userId: string,
  raw: ProblemInput,
): Promise<ProblemWithPatterns> {
  const input = problemInputSchema.parse(raw);
  const patternIds = await assertOwnPatterns(db, userId, input.patternIds);
  const problem = await db.transaction(async (tx) => {
    const row = (
      await tx
        .insert(problems)
        .values({
          userId,
          title: input.title,
          url: input.url,
          difficulty: input.difficulty,
          keyIdeaNotes: input.keyIdeaNotes,
        })
        .returning()
    )[0];
    if (patternIds.length > 0) {
      await tx
        .insert(problemPatterns)
        .values(patternIds.map((patternId) => ({ problemId: row.id, patternId })));
    }
    return row;
  });
  return { ...problem, patterns: (await patternsFor(db, [problem.id])).get(problem.id) ?? [] };
}

export async function updateProblem(
  db: Db,
  userId: string,
  id: string,
  raw: ProblemInput,
): Promise<ProblemWithPatterns> {
  const input = problemInputSchema.parse(raw);
  const patternIds = await assertOwnPatterns(db, userId, input.patternIds);
  await db.transaction(async (tx) => {
    const row = (
      await tx
        .update(problems)
        .set({
          title: input.title,
          url: input.url,
          difficulty: input.difficulty,
          keyIdeaNotes: input.keyIdeaNotes,
          updatedAt: new Date(),
        })
        .where(and(eq(problems.id, id), eq(problems.userId, userId)))
        .returning({ id: problems.id })
    )[0];
    if (!row) throw new NotFoundError("Problem");
    await tx.delete(problemPatterns).where(eq(problemPatterns.problemId, id));
    if (patternIds.length > 0) {
      await tx
        .insert(problemPatterns)
        .values(patternIds.map((patternId) => ({ problemId: id, patternId })));
    }
  });
  return (await getProblem(db, userId, id))!;
}

export async function deleteProblem(db: Db, userId: string, id: string) {
  const row = (
    await db
      .delete(problems)
      .where(and(eq(problems.id, id), eq(problems.userId, userId)))
      .returning({ id: problems.id })
  )[0];
  if (!row) throw new NotFoundError("Problem");
}

export async function getProblem(
  db: Db,
  userId: string,
  id: string,
): Promise<ProblemWithPatterns | null> {
  const row = (
    await db
      .select()
      .from(problems)
      .where(and(eq(problems.id, id), eq(problems.userId, userId)))
  )[0];
  if (!row) return null;
  return { ...row, patterns: (await patternsFor(db, [row.id])).get(row.id) ?? [] };
}

export async function listProblems(
  db: Db,
  userId: string,
  filters: ProblemFilters = {},
): Promise<ProblemWithPatterns[]> {
  const conditions: SQL[] = [eq(problems.userId, userId)];
  if (filters.difficulty) conditions.push(eq(problems.difficulty, filters.difficulty));
  if (filters.status) conditions.push(eq(problems.status, filters.status));
  if (filters.search?.trim()) {
    const escaped = filters.search
      .trim()
      .toLowerCase()
      .replace(/[\\%_]/g, (c) => `\\${c}`);
    conditions.push(sql`lower(${problems.title}) like ${`%${escaped}%`} escape '\\'`);
  }
  if (filters.dueOn) conditions.push(...dueConditions(filters.dueOn));
  if (filters.listId) {
    const rows = dsaListRows(filters.listId);
    const match = or(
      inArray(
        problems.url,
        rows.map(([, slug]) => leetcodeUrl(slug)),
      ),
      inArray(
        sql`lower(trim(${problems.title}))`,
        rows.map(([title]) => title.toLowerCase()),
      ),
    );
    if (match) conditions.push(match);
  }
  if (filters.patternId) {
    conditions.push(
      inArray(
        problems.id,
        db
          .select({ id: problemPatterns.problemId })
          .from(problemPatterns)
          .where(eq(problemPatterns.patternId, filters.patternId)),
      ),
    );
  }
  const rows = await db
    .select()
    .from(problems)
    .where(and(...conditions))
    .orderBy(desc(problems.createdAt), asc(problems.title));
  const byProblem = await patternsFor(
    db,
    rows.map((r) => r.id),
  );
  return rows.map((r) => ({ ...r, patterns: byProblem.get(r.id) ?? [] }));
}
