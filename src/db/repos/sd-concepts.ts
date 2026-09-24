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

function uniqueName<T>(name: string, fn: () => T): T {
  try {
    return fn();
  } catch (error) {
    if (isUniqueViolation(error))
      throw new ValidationError(`You already have a concept named "${name}"`);
    throw error;
  }
}

export function listConcepts(db: Db, userId: string): Concept[] {
  return db
    .select()
    .from(sdConcepts)
    .where(eq(sdConcepts.userId, userId))
    .orderBy(asc(sdConcepts.name))
    .all();
}

export function listConceptCategories(db: Db, userId: string): string[] {
  const set = new Set(
    listConcepts(db, userId)
      .map((c) => c.category)
      .filter(Boolean),
  );
  return [...set].sort((a, b) => a.localeCompare(b));
}

export function createConcept(db: Db, userId: string, raw: ConceptInput): Concept {
  const input = conceptInputSchema.parse(raw);
  return uniqueName(input.name, () =>
    db
      .insert(sdConcepts)
      .values({ userId, ...input })
      .returning()
      .get(),
  );
}

export function updateConcept(db: Db, userId: string, id: string, raw: ConceptInput): Concept {
  const input = conceptInputSchema.parse(raw);
  const row = uniqueName(input.name, () =>
    db
      .update(sdConcepts)
      .set({ ...input, updatedAt: new Date() })
      .where(and(eq(sdConcepts.id, id), eq(sdConcepts.userId, userId)))
      .returning()
      .get(),
  );
  if (!row) throw new NotFoundError("Concept");
  return row;
}

export function deleteConcept(db: Db, userId: string, id: string) {
  const row = db
    .delete(sdConcepts)
    .where(and(eq(sdConcepts.id, id), eq(sdConcepts.userId, userId)))
    .returning({ id: sdConcepts.id })
    .get();
  if (!row) throw new NotFoundError("Concept");
}

/** Records a review on `date`, optionally updating confidence. */
export function reviewConcept(
  db: Db,
  userId: string,
  id: string,
  { date, confidence }: { date: ISODate; confidence?: number },
): Concept {
  if (!isISODate(date)) throw new ValidationError("Invalid date");
  return db.transaction((tx) => {
    const concept = tx
      .select()
      .from(sdConcepts)
      .where(and(eq(sdConcepts.id, id), eq(sdConcepts.userId, userId)))
      .get();
    if (!concept) throw new NotFoundError("Concept");
    const confidenceAfter =
      confidence === undefined ? concept.confidence : confidenceSchema.parse(confidence);
    tx.insert(sdConceptReviews).values({ userId, conceptId: id, date, confidenceAfter }).run();
    const lastReviewedDate =
      concept.lastReviewedDate && concept.lastReviewedDate > date ? concept.lastReviewedDate : date;
    return tx
      .update(sdConcepts)
      .set({ confidence: confidenceAfter, lastReviewedDate, updatedAt: new Date() })
      .where(eq(sdConcepts.id, id))
      .returning()
      .get();
  });
}

export function listConceptReviews(db: Db, userId: string): ConceptReview[] {
  return db
    .select()
    .from(sdConceptReviews)
    .where(eq(sdConceptReviews.userId, userId))
    .orderBy(desc(sdConceptReviews.date))
    .all();
}
