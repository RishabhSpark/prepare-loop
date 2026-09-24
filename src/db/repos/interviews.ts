import { and, asc, eq, inArray, max } from "drizzle-orm";
import { z } from "zod";
import { isISODate } from "@/core/dates";
import { INTERVIEW_OUTCOMES, ROUND_TYPES } from "@/core/domain";
import type { Db } from "../client";
import {
  applications,
  companies,
  interviewChecklistItems,
  interviewPatterns,
  interviews,
  patterns,
} from "../schema";
import { NotFoundError, ValidationError } from "./errors";

export const interviewInputSchema = z.object({
  applicationId: z.string().min(1, "Pick an application"),
  roundType: z.enum(ROUND_TYPES, { error: "Pick a round type" }),
  scheduledDate: z.string().refine(isISODate, "Use a valid date"),
  scheduledTime: z
    .string()
    .trim()
    .default("")
    .transform((v) => (v === "" ? null : v))
    .pipe(
      z
        .string()
        .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a valid time")
        .nullable(),
    ),
  durationMinutes: z
    .int()
    .min(1)
    .max(24 * 60)
    .nullable()
    .default(null),
  outcome: z.enum(INTERVIEW_OUTCOMES).default("pending"),
  feedbackNotes: z.string().max(20_000).default(""),
  patternIds: z.array(z.string()).default([]),
});
export type InterviewInput = z.input<typeof interviewInputSchema>;
export type Interview = typeof interviews.$inferSelect;
export type ChecklistItem = typeof interviewChecklistItems.$inferSelect;
export type InterviewSummary = Interview & {
  companyName: string;
  role: string;
  patterns: { id: string; name: string }[];
};
export type InterviewDetail = InterviewSummary & { checklist: ChecklistItem[] };

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type DbOrTx = Db | Tx;

function assertOwnApplication(db: DbOrTx, userId: string, applicationId: string) {
  const row = db
    .select({ id: applications.id })
    .from(applications)
    .where(and(eq(applications.id, applicationId), eq(applications.userId, userId)))
    .get();
  if (!row) throw new ValidationError("Unknown application");
}

function assertOwnPatterns(db: DbOrTx, userId: string, ids: string[]) {
  const unique = [...new Set(ids)];
  if (unique.length === 0) return unique;
  const found = db
    .select({ id: patterns.id })
    .from(patterns)
    .where(and(eq(patterns.userId, userId), inArray(patterns.id, unique)))
    .all();
  if (found.length !== unique.length) throw new ValidationError("Unknown pattern selected");
  return unique;
}

function patternsFor(db: DbOrTx, interviewIds: string[]) {
  const map = new Map<string, { id: string; name: string }[]>();
  if (interviewIds.length === 0) return map;
  const rows = db
    .select({ interviewId: interviewPatterns.interviewId, id: patterns.id, name: patterns.name })
    .from(interviewPatterns)
    .innerJoin(patterns, eq(patterns.id, interviewPatterns.patternId))
    .where(inArray(interviewPatterns.interviewId, interviewIds))
    .orderBy(asc(patterns.sortOrder))
    .all();
  for (const r of rows) {
    const list = map.get(r.interviewId) ?? [];
    list.push({ id: r.id, name: r.name });
    map.set(r.interviewId, list);
  }
  return map;
}

export function listInterviews(
  db: Db,
  userId: string,
  { applicationId }: { applicationId?: string } = {},
): InterviewSummary[] {
  const rows = db
    .select({ interview: interviews, companyName: companies.name, role: applications.role })
    .from(interviews)
    .innerJoin(applications, eq(applications.id, interviews.applicationId))
    .innerJoin(companies, eq(companies.id, applications.companyId))
    .where(
      and(
        eq(interviews.userId, userId),
        applicationId ? eq(interviews.applicationId, applicationId) : undefined,
      ),
    )
    .orderBy(asc(interviews.scheduledDate), asc(interviews.scheduledTime))
    .all();
  const pats = patternsFor(
    db,
    rows.map((r) => r.interview.id),
  );
  return rows.map((r) => ({
    ...r.interview,
    companyName: r.companyName,
    role: r.role,
    patterns: pats.get(r.interview.id) ?? [],
  }));
}

export function getInterview(db: Db, userId: string, id: string): InterviewDetail | null {
  const summary = listInterviews(db, userId).find((i) => i.id === id);
  if (!summary) return null;
  const checklist = db
    .select()
    .from(interviewChecklistItems)
    .where(eq(interviewChecklistItems.interviewId, id))
    .orderBy(asc(interviewChecklistItems.sortOrder))
    .all();
  return { ...summary, checklist };
}

function writePatterns(tx: Tx, interviewId: string, patternIds: string[]) {
  tx.delete(interviewPatterns).where(eq(interviewPatterns.interviewId, interviewId)).run();
  if (patternIds.length > 0) {
    tx.insert(interviewPatterns)
      .values(patternIds.map((patternId) => ({ interviewId, patternId })))
      .run();
  }
}

export function createInterview(db: Db, userId: string, raw: InterviewInput): Interview {
  const { patternIds: rawPatterns, ...input } = interviewInputSchema.parse(raw);
  return db.transaction((tx) => {
    assertOwnApplication(tx, userId, input.applicationId);
    const patternIds = assertOwnPatterns(tx, userId, rawPatterns);
    const row = tx
      .insert(interviews)
      .values({ userId, ...input })
      .returning()
      .get();
    writePatterns(tx, row.id, patternIds);
    return row;
  });
}

function ownedInterview(db: DbOrTx, userId: string, id: string) {
  const row = db
    .select()
    .from(interviews)
    .where(and(eq(interviews.id, id), eq(interviews.userId, userId)))
    .get();
  if (!row) throw new NotFoundError("Interview");
  return row;
}

export function updateInterview(
  db: Db,
  userId: string,
  id: string,
  raw: InterviewInput,
): Interview {
  const { patternIds: rawPatterns, ...input } = interviewInputSchema.parse(raw);
  return db.transaction((tx) => {
    ownedInterview(tx, userId, id);
    assertOwnApplication(tx, userId, input.applicationId);
    const patternIds = assertOwnPatterns(tx, userId, rawPatterns);
    const row = tx
      .update(interviews)
      .set({ ...input, updatedAt: new Date() })
      .where(eq(interviews.id, id))
      .returning()
      .get();
    writePatterns(tx, id, patternIds);
    return row;
  });
}

export function deleteInterview(db: Db, userId: string, id: string) {
  const row = db
    .delete(interviews)
    .where(and(eq(interviews.id, id), eq(interviews.userId, userId)))
    .returning({ id: interviews.id })
    .get();
  if (!row) throw new NotFoundError("Interview");
}

const checklistTextSchema = z
  .string()
  .trim()
  .min(1, "Write something to check off")
  .max(500, "Keep it under 500 characters");

export function addChecklistItem(db: Db, userId: string, interviewId: string, rawText: string) {
  const text = checklistTextSchema.parse(rawText);
  ownedInterview(db, userId, interviewId);
  const last = db
    .select({ value: max(interviewChecklistItems.sortOrder) })
    .from(interviewChecklistItems)
    .where(eq(interviewChecklistItems.interviewId, interviewId))
    .get();
  return db
    .insert(interviewChecklistItems)
    .values({ userId, interviewId, text, sortOrder: (last?.value ?? -1) + 1 })
    .returning()
    .get();
}

export function setChecklistItemDone(db: Db, userId: string, itemId: string, done: boolean) {
  const row = db
    .update(interviewChecklistItems)
    .set({ done, updatedAt: new Date() })
    .where(and(eq(interviewChecklistItems.id, itemId), eq(interviewChecklistItems.userId, userId)))
    .returning({ id: interviewChecklistItems.id })
    .get();
  if (!row) throw new NotFoundError("Checklist item");
}

export function deleteChecklistItem(db: Db, userId: string, itemId: string) {
  const row = db
    .delete(interviewChecklistItems)
    .where(and(eq(interviewChecklistItems.id, itemId), eq(interviewChecklistItems.userId, userId)))
    .returning({ id: interviewChecklistItems.id })
    .get();
  if (!row) throw new NotFoundError("Checklist item");
}
