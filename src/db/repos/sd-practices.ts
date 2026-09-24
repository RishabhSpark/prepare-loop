import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { isISODate, type ISODate } from "@/core/dates";
import type { Db } from "../client";
import { sdPractices } from "../schema";
import { NotFoundError } from "./errors";
import { confidenceSchema } from "./sd-concepts";

export function practiceInputSchema(today: ISODate) {
  return z.object({
    problemName: z.string().trim().min(1, "What did you design?").max(200, "Name is too long"),
    date: z
      .string()
      .refine(isISODate, "Use a valid date")
      .refine((d) => d <= today, "Practice can't be in the future"),
    selfRating: confidenceSchema,
    missed: z.string().max(20_000).default(""),
    notes: z.string().max(20_000).default(""),
  });
}
export type PracticeInput = z.input<ReturnType<typeof practiceInputSchema>>;
export type Practice = typeof sdPractices.$inferSelect;

export async function listPractices(db: Db, userId: string): Promise<Practice[]> {
  return await db
    .select()
    .from(sdPractices)
    .where(eq(sdPractices.userId, userId))
    .orderBy(desc(sdPractices.date), desc(sdPractices.createdAt));
}

export async function createPractice(db: Db, userId: string, raw: PracticeInput, today: ISODate) {
  const input = practiceInputSchema(today).parse(raw);
  return (
    await db
      .insert(sdPractices)
      .values({ userId, ...input })
      .returning()
  )[0];
}

export async function updatePractice(
  db: Db,
  userId: string,
  id: string,
  raw: PracticeInput,
  today: ISODate,
) {
  const input = practiceInputSchema(today).parse(raw);
  const row = (
    await db
      .update(sdPractices)
      .set({ ...input, updatedAt: new Date() })
      .where(and(eq(sdPractices.id, id), eq(sdPractices.userId, userId)))
      .returning()
  )[0];
  if (!row) throw new NotFoundError("Practice session");
  return row;
}

export async function deletePractice(db: Db, userId: string, id: string) {
  const row = (
    await db
      .delete(sdPractices)
      .where(and(eq(sdPractices.id, id), eq(sdPractices.userId, userId)))
      .returning({ id: sdPractices.id })
  )[0];
  if (!row) throw new NotFoundError("Practice session");
}
