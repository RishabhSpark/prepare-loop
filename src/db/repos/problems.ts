import { and, asc, desc, eq, inArray, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "../client";
import {
  DIFFICULTIES,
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
};

export type ProblemPatternRef = { id: string; name: string };
export type Problem = typeof problems.$inferSelect;
export type ProblemWithPatterns = Problem & { patterns: ProblemPatternRef[] };

function assertOwnPatterns(db: Db, userId: string, patternIds: string[]) {
  const unique = [...new Set(patternIds)];
  if (unique.length === 0) return unique;
  const found = db
    .select({ id: patterns.id })
    .from(patterns)
    .where(and(eq(patterns.userId, userId), inArray(patterns.id, unique)))
    .all();
  if (found.length !== unique.length) throw new ValidationError("Unknown pattern selected");
  return unique;
}

function patternsFor(db: Db, problemIds: string[]): Map<string, ProblemPatternRef[]> {
  const map = new Map<string, ProblemPatternRef[]>();
  if (problemIds.length === 0) return map;
  const rows = db
    .select({ problemId: problemPatterns.problemId, id: patterns.id, name: patterns.name })
    .from(problemPatterns)
    .innerJoin(patterns, eq(patterns.id, problemPatterns.patternId))
    .where(inArray(problemPatterns.problemId, problemIds))
    .orderBy(asc(patterns.sortOrder))
    .all();
  for (const { problemId, id, name } of rows) {
    const list = map.get(problemId) ?? [];
    list.push({ id, name });
    map.set(problemId, list);
  }
  return map;
}

export function createProblem(db: Db, userId: string, raw: ProblemInput): ProblemWithPatterns {
  const input = problemInputSchema.parse(raw);
  const patternIds = assertOwnPatterns(db, userId, input.patternIds);
  const problem = db.transaction((tx) => {
    const row = tx
      .insert(problems)
      .values({
        userId,
        title: input.title,
        url: input.url,
        difficulty: input.difficulty,
        keyIdeaNotes: input.keyIdeaNotes,
      })
      .returning()
      .get();
    if (patternIds.length > 0) {
      tx.insert(problemPatterns)
        .values(patternIds.map((patternId) => ({ problemId: row.id, patternId })))
        .run();
    }
    return row;
  });
  return { ...problem, patterns: patternsFor(db, [problem.id]).get(problem.id) ?? [] };
}

export function updateProblem(
  db: Db,
  userId: string,
  id: string,
  raw: ProblemInput,
): ProblemWithPatterns {
  const input = problemInputSchema.parse(raw);
  const patternIds = assertOwnPatterns(db, userId, input.patternIds);
  db.transaction((tx) => {
    const row = tx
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
      .get();
    if (!row) throw new NotFoundError("Problem");
    tx.delete(problemPatterns).where(eq(problemPatterns.problemId, id)).run();
    if (patternIds.length > 0) {
      tx.insert(problemPatterns)
        .values(patternIds.map((patternId) => ({ problemId: id, patternId })))
        .run();
    }
  });
  return getProblem(db, userId, id)!;
}

export function deleteProblem(db: Db, userId: string, id: string) {
  const row = db
    .delete(problems)
    .where(and(eq(problems.id, id), eq(problems.userId, userId)))
    .returning({ id: problems.id })
    .get();
  if (!row) throw new NotFoundError("Problem");
}

export function getProblem(db: Db, userId: string, id: string): ProblemWithPatterns | null {
  const row = db
    .select()
    .from(problems)
    .where(and(eq(problems.id, id), eq(problems.userId, userId)))
    .get();
  if (!row) return null;
  return { ...row, patterns: patternsFor(db, [row.id]).get(row.id) ?? [] };
}

export function listProblems(
  db: Db,
  userId: string,
  filters: ProblemFilters = {},
): ProblemWithPatterns[] {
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
  const rows = db
    .select()
    .from(problems)
    .where(and(...conditions))
    .orderBy(desc(problems.createdAt), asc(problems.title))
    .all();
  const byProblem = patternsFor(
    db,
    rows.map((r) => r.id),
  );
  return rows.map((r) => ({ ...r, patterns: byProblem.get(r.id) ?? [] }));
}
