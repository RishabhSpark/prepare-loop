import { and, asc, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { isISODate, type ISODate } from "@/core/dates";
import type { Db } from "../client";
import { sdConceptReviews, sdConcepts } from "../schema";
import { NotFoundError, ValidationError, isUniqueViolation } from "./errors";

export const confidenceSchema = z
  .int("Pick a confidence from 1 to 5")
  .min(1, "Pick a confidence from 1 to 5")
  .max(5, "Pick a confidence from 1 to 5");

const linkSchema = z.url({
  protocol: /^https?$/,
  error: "Resource links must be full http(s) URLs",
});

export const conceptInputSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120, "Name is too long"),
  category: z.string().trim().max(60, "Category is too long").default(""),
  confidence: confidenceSchema,
  notes: z.string().max(20_000).default(""),
  resourceLinks: z
    .array(z.string().trim())
    .default([])
    .transform((links) => links.filter(Boolean))
    .pipe(z.array(linkSchema).max(50)),
});
export type ConceptInput = z.input<typeof conceptInputSchema>;
export type Concept = typeof sdConcepts.$inferSelect;
export type ConceptReview = typeof sdConceptReviews.$inferSelect;

async function uniqueName<T>(name: string, fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    if (isUniqueViolation(error))
      throw new ValidationError(`You already have a concept named "${name}"`);
    throw error;
  }
}

export async function listConcepts(db: Db, userId: string): Promise<Concept[]> {
  return await db
    .select()
    .from(sdConcepts)
    .where(eq(sdConcepts.userId, userId))
    .orderBy(asc(sdConcepts.name));
}

export async function listConceptCategories(db: Db, userId: string): Promise<string[]> {
  const set = new Set((await listConcepts(db, userId)).map((c) => c.category).filter(Boolean));
  return [...set].sort((a, b) => a.localeCompare(b));
}

export async function createConcept(db: Db, userId: string, raw: ConceptInput): Promise<Concept> {
  const input = conceptInputSchema.parse(raw);
  return await uniqueName(
    input.name,
    async () =>
      (
        await db
          .insert(sdConcepts)
          .values({ userId, ...input })
          .returning()
      )[0],
  );
}

export async function updateConcept(
  db: Db,
  userId: string,
  id: string,
  raw: ConceptInput,
): Promise<Concept> {
  const input = conceptInputSchema.parse(raw);
  const row = await uniqueName(
    input.name,
    async () =>
      (
        await db
          .update(sdConcepts)
          .set({ ...input, updatedAt: new Date() })
          .where(and(eq(sdConcepts.id, id), eq(sdConcepts.userId, userId)))
          .returning()
      )[0],
  );
  if (!row) throw new NotFoundError("Concept");
  return row;
}

export async function deleteConcept(db: Db, userId: string, id: string) {
  const row = (
    await db
      .delete(sdConcepts)
      .where(and(eq(sdConcepts.id, id), eq(sdConcepts.userId, userId)))
      .returning({ id: sdConcepts.id })
  )[0];
  if (!row) throw new NotFoundError("Concept");
}

/** Records a review on `date`, optionally updating confidence. */
export async function reviewConcept(
  db: Db,
  userId: string,
  id: string,
  { date, confidence }: { date: ISODate; confidence?: number },
): Promise<Concept> {
  if (!isISODate(date)) throw new ValidationError("Invalid date");
  return await db.transaction(async (tx) => {
    const concept = (
      await tx
        .select()
        .from(sdConcepts)
        .where(and(eq(sdConcepts.id, id), eq(sdConcepts.userId, userId)))
    )[0];
    if (!concept) throw new NotFoundError("Concept");
    const confidenceAfter =
      confidence === undefined ? concept.confidence : confidenceSchema.parse(confidence);
    await tx.insert(sdConceptReviews).values({ userId, conceptId: id, date, confidenceAfter });
    const lastReviewedDate =
      concept.lastReviewedDate && concept.lastReviewedDate > date ? concept.lastReviewedDate : date;
    return (
      await tx
        .update(sdConcepts)
        .set({ confidence: confidenceAfter, lastReviewedDate, updatedAt: new Date() })
        .where(eq(sdConcepts.id, id))
        .returning()
    )[0];
  });
}

export async function listConceptReviews(db: Db, userId: string): Promise<ConceptReview[]> {
  return await db
    .select()
    .from(sdConceptReviews)
    .where(eq(sdConceptReviews.userId, userId))
    .orderBy(desc(sdConceptReviews.date));
}
