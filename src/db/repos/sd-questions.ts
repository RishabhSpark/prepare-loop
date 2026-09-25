import { and, asc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { DIFFICULTIES } from "@/core/domain";
import { SD_QUESTIONS } from "@/presets/sd-data";
import type { Db } from "../client";
import { sdQuestions } from "../schema";
import { NotFoundError, ValidationError, isUniqueViolation } from "./errors";

/** The user's own system design questions, alongside the built-in bank. */

export const sdQuestionInputSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(200, "Name is too long"),
  category: z.string().trim().max(60, "Category is too long").default(""),
  difficulty: z.enum(DIFFICULTIES, { error: "Pick a difficulty" }),
  notes: z.string().max(20_000).default(""),
});
export type SdQuestionInput = z.input<typeof sdQuestionInputSchema>;
export type SdQuestion = typeof sdQuestions.$inferSelect;

const BUILT_IN = new Set(SD_QUESTIONS.map(([name]) => name.toLowerCase()));

async function guarded<T>(name: string, fn: () => Promise<T>): Promise<T> {
  if (BUILT_IN.has(name.trim().toLowerCase())) {
    throw new ValidationError(`"${name.trim()}" is already in the built-in question bank`);
  }
  try {
    return await fn();
  } catch (error) {
    if (isUniqueViolation(error))
      throw new ValidationError(`You already have a question named "${name.trim()}"`);
    throw error;
  }
}

export async function listSdQuestions(db: Db, userId: string): Promise<SdQuestion[]> {
  return await db
    .select()
    .from(sdQuestions)
    .where(eq(sdQuestions.userId, userId))
    .orderBy(asc(sdQuestions.category), asc(sql`lower(${sdQuestions.name})`));
}

export async function createSdQuestion(
  db: Db,
  userId: string,
  raw: SdQuestionInput,
): Promise<SdQuestion> {
  const input = sdQuestionInputSchema.parse(raw);
  return await guarded(
    input.name,
    async () =>
      (
        await db
          .insert(sdQuestions)
          .values({ userId, ...input })
          .returning()
      )[0]!,
  );
}

export async function updateSdQuestion(
  db: Db,
  userId: string,
  id: string,
  raw: SdQuestionInput,
): Promise<SdQuestion> {
  const input = sdQuestionInputSchema.parse(raw);
  const row = await guarded(
    input.name,
    async () =>
      (
        await db
          .update(sdQuestions)
          .set({ ...input, updatedAt: new Date() })
          .where(and(eq(sdQuestions.id, id), eq(sdQuestions.userId, userId)))
          .returning()
      )[0],
  );
  if (!row) throw new NotFoundError("Question");
  return row;
}

export async function deleteSdQuestion(db: Db, userId: string, id: string) {
  const row = (
    await db
      .delete(sdQuestions)
      .where(and(eq(sdQuestions.id, id), eq(sdQuestions.userId, userId)))
      .returning({ id: sdQuestions.id })
  )[0];
  if (!row) throw new NotFoundError("Question");
}
