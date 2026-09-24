import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { isISODate, type ISODate } from "@/core/dates";
import { weekStart } from "@/core/stats";
import type { Db } from "../client";
import { weeklyReviews } from "../schema";

export const reflectionSchema = z.object({
  wentWell: z.string().max(20_000).default(""),
  toImprove: z.string().max(20_000).default(""),
  nextWeekFocus: z.string().max(20_000).default(""),
});
export type Reflection = z.infer<typeof reflectionSchema>;

function mondayOf(date: ISODate) {
  if (!isISODate(date)) throw new Error("Invalid date");
  return weekStart(date);
}

export function getReflection(db: Db, userId: string, week: ISODate): Reflection | null {
  const row = db
    .select()
    .from(weeklyReviews)
    .where(and(eq(weeklyReviews.userId, userId), eq(weeklyReviews.weekStartDate, mondayOf(week))))
    .get();
  return row
    ? { wentWell: row.wentWell, toImprove: row.toImprove, nextWeekFocus: row.nextWeekFocus }
    : null;
}

export function saveReflection(
  db: Db,
  userId: string,
  week: ISODate,
  raw: z.input<typeof reflectionSchema>,
) {
  const values = reflectionSchema.parse(raw);
  db.insert(weeklyReviews)
    .values({ userId, weekStartDate: mondayOf(week), ...values })
    .onConflictDoUpdate({
      target: [weeklyReviews.userId, weeklyReviews.weekStartDate],
      set: { ...values, updatedAt: new Date() },
    })
    .run();
}
