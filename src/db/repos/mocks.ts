import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { isISODate, type ISODate } from "@/core/dates";
import { ROUND_TYPES } from "@/core/domain";
import type { Db } from "../client";
import { mockInterviews } from "../schema";
import { NotFoundError } from "./errors";
import { confidenceSchema } from "./sd-concepts";

export function mockInputSchema(today: ISODate) {
  return z.object({
    date: z
      .string()
      .refine(isISODate, "Use a valid date")
      .refine((d) => d <= today, "A mock can't be in the future"),
    type: z.enum(ROUND_TYPES, { error: "Pick a type" }),
    partner: z.string().trim().max(200).default(""),
    rating: confidenceSchema,
    feedback: z.string().max(20_000).default(""),
  });
}
export type MockInput = z.input<ReturnType<typeof mockInputSchema>>;
export type MockInterview = typeof mockInterviews.$inferSelect;

export async function listMocks(db: Db, userId: string): Promise<MockInterview[]> {
  return await db
    .select()
    .from(mockInterviews)
    .where(eq(mockInterviews.userId, userId))
    .orderBy(desc(mockInterviews.date), desc(mockInterviews.createdAt));
}

export async function createMock(db: Db, userId: string, raw: MockInput, today: ISODate) {
  const input = mockInputSchema(today).parse(raw);
  return (
    await db
      .insert(mockInterviews)
      .values({ userId, ...input })
      .returning()
  )[0];
}

export async function updateMock(
  db: Db,
  userId: string,
  id: string,
  raw: MockInput,
  today: ISODate,
) {
  const input = mockInputSchema(today).parse(raw);
  const row = (
    await db
      .update(mockInterviews)
      .set({ ...input, updatedAt: new Date() })
      .where(and(eq(mockInterviews.id, id), eq(mockInterviews.userId, userId)))
      .returning()
  )[0];
  if (!row) throw new NotFoundError("Mock interview");
  return row;
}

export async function deleteMock(db: Db, userId: string, id: string) {
  const row = (
    await db
      .delete(mockInterviews)
      .where(and(eq(mockInterviews.id, id), eq(mockInterviews.userId, userId)))
      .returning({ id: mockInterviews.id })
  )[0];
  if (!row) throw new NotFoundError("Mock interview");
}
