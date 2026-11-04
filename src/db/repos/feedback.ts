import { and, count, desc, eq, gte } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "../client";
import { feedback, users } from "../schema";
import { FEEDBACK_KINDS, FEEDBACK_STATUSES } from "../schema/shared";
import { NotFoundError, ValidationError } from "./errors";

/** How many reports and requests one person can send in a day. */
export const DAILY_FEEDBACK_LIMIT = 10;

export const feedbackInputSchema = z.object({
  kind: z.enum(FEEDBACK_KINDS, { error: "Choose bug or feature" }),
  title: z
    .string()
    .trim()
    .min(3, "Give it a short title (at least 3 characters)")
    .max(120, "Keep the title under 120 characters"),
  description: z
    .string()
    .trim()
    .min(10, "Add a few details (at least 10 characters)")
    .max(5000, "Keep the description under 5000 characters"),
  /** The page it was sent from, if the form knows. */
  page: z.string().trim().max(200).default(""),
});
export type FeedbackInput = z.input<typeof feedbackInputSchema>;
export type Feedback = typeof feedback.$inferSelect;

export async function createFeedback(
  db: Db,
  userId: string,
  raw: FeedbackInput,
  context: { appVersion: string; now?: Date },
): Promise<Feedback> {
  const input = feedbackInputSchema.parse(raw);
  const now = context.now ?? new Date();
  const since = new Date(now.getTime() - 24 * 3600 * 1000);
  const recent = (
    await db
      .select({ n: count() })
      .from(feedback)
      .where(and(eq(feedback.userId, userId), gte(feedback.createdAt, since)))
  )[0].n;
  if (Number(recent) >= DAILY_FEEDBACK_LIMIT) {
    throw new ValidationError(
      `You've sent ${DAILY_FEEDBACK_LIMIT} reports today. Please try again tomorrow, or add details to an earlier one.`,
    );
  }
  return (
    await db
      .insert(feedback)
      .values({
        userId,
        kind: input.kind,
        title: input.title,
        body: input.description,
        page: input.page,
        appVersion: context.appVersion,
      })
      .returning()
  )[0];
}

/** The person's own submissions, newest first. */
export async function listOwnFeedback(
  db: Db,
  userId: string,
  kind?: Feedback["kind"],
): Promise<Feedback[]> {
  return await db
    .select()
    .from(feedback)
    .where(and(eq(feedback.userId, userId), kind ? eq(feedback.kind, kind) : undefined))
    .orderBy(desc(feedback.createdAt));
}

export type FeedbackWithAuthor = Feedback & {
  authorName: string | null;
  authorEmail: string | null;
};

/** Everyone's submissions, for operators. Never call this for a normal user's request. */
export async function listAllFeedback(
  db: Db,
  filter: { kind?: Feedback["kind"]; status?: Feedback["status"] } = {},
): Promise<FeedbackWithAuthor[]> {
  const rows = await db
    .select({ item: feedback, authorName: users.name, authorEmail: users.email })
    .from(feedback)
    .innerJoin(users, eq(users.id, feedback.userId))
    .where(
      and(
        filter.kind ? eq(feedback.kind, filter.kind) : undefined,
        filter.status ? eq(feedback.status, filter.status) : undefined,
      ),
    )
    .orderBy(desc(feedback.createdAt));
  return rows.map((r) => ({ ...r.item, authorName: r.authorName, authorEmail: r.authorEmail }));
}

export const feedbackUpdateSchema = z.object({
  status: z.enum(FEEDBACK_STATUSES, { error: "Pick a status" }),
  adminNote: z.string().trim().max(2000, "Keep the reply under 2000 characters").default(""),
});

/** Sets the status and reply on a submission. Operators only. */
export async function updateFeedback(
  db: Db,
  id: string,
  raw: z.input<typeof feedbackUpdateSchema>,
): Promise<Feedback> {
  const input = feedbackUpdateSchema.parse(raw);
  const row = (await db.update(feedback).set(input).where(eq(feedback.id, id)).returning())[0];
  if (!row) throw new NotFoundError("Feedback");
  return row;
}
