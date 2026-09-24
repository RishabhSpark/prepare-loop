import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import type { ISODate } from "@/core/dates";
import { APPLICATION_STAGES, COMPANY_TIERS, type CompanyTier } from "@/core/domain";
import type { Extraction, ProposedChange } from "@/core/email";
import type { Db } from "../client";
import { EMAIL_PARSE_STATUSES, emailMessages, emailSuggestions } from "../schema";
import { createApplication, moveApplication } from "./applications";
import { NotFoundError, ValidationError } from "./errors";

export const SNIPPET_MAX = 500;

export type EmailMessage = typeof emailMessages.$inferSelect;
export type EmailSuggestion = typeof emailSuggestions.$inferSelect;
export type SuggestionWithEmail = EmailSuggestion & {
  email: Pick<EmailMessage, "sender" | "subject" | "snippet" | "receivedDate">;
};

/** Which of these Gmail message ids have already been processed for the user. */
export async function processedMessageIds(
  db: Db,
  userId: string,
  ids: string[],
): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  return new Set(
    (
      await db
        .select({ id: emailMessages.gmailMessageId })
        .from(emailMessages)
        .where(and(eq(emailMessages.userId, userId), inArray(emailMessages.gmailMessageId, ids)))
    ).map((r) => r.id),
  );
}

export async function recordMessage(
  db: Db,
  userId: string,
  m: {
    gmailMessageId: string;
    receivedDate: ISODate;
    sender: string;
    subject: string;
    snippet: string;
    parseStatus: (typeof EMAIL_PARSE_STATUSES)[number];
    parseError?: string | null;
    extracted?: Extraction | null;
  },
): Promise<EmailMessage> {
  return (
    await db
      .insert(emailMessages)
      .values({
        userId,
        gmailMessageId: m.gmailMessageId,
        receivedDate: m.receivedDate,
        sender: m.sender.slice(0, 300),
        subject: m.subject.slice(0, 500),
        snippet: m.snippet.slice(0, SNIPPET_MAX),
        parseStatus: m.parseStatus,
        parseError: m.parseError ?? null,
        extracted: m.extracted ?? null,
      })
      .returning()
  )[0];
}

function sameChange(a: ProposedChange, b: ProposedChange) {
  if (a.kind === "update_stage" && b.kind === "update_stage") {
    return a.applicationId === b.applicationId && a.toStage === b.toStage;
  }
  if (a.kind === "create_application" && b.kind === "create_application") {
    return a.companyName.toLowerCase() === b.companyName.toLowerCase() && a.stage === b.stage;
  }
  return false;
}

/** Adds a pending suggestion unless an identical one is already waiting. */
export async function addSuggestion(
  db: Db,
  userId: string,
  emailMessageId: string,
  proposed: ProposedChange,
): Promise<EmailSuggestion | null> {
  const pending = await listPendingSuggestions(db, userId);
  if (pending.some((p) => sameChange(p.proposed, proposed))) return null;
  return (
    await db.insert(emailSuggestions).values({ userId, emailMessageId, proposed }).returning()
  )[0];
}

export async function listPendingSuggestions(
  db: Db,
  userId: string,
): Promise<SuggestionWithEmail[]> {
  return (
    await db
      .select({
        suggestion: emailSuggestions,
        sender: emailMessages.sender,
        subject: emailMessages.subject,
        snippet: emailMessages.snippet,
        receivedDate: emailMessages.receivedDate,
      })
      .from(emailSuggestions)
      .innerJoin(emailMessages, eq(emailMessages.id, emailSuggestions.emailMessageId))
      .where(and(eq(emailSuggestions.userId, userId), eq(emailSuggestions.status, "pending")))
      .orderBy(desc(emailMessages.receivedDate))
  ).map((r) => ({
    ...r.suggestion,
    email: {
      sender: r.sender,
      subject: r.subject,
      snippet: r.snippet,
      receivedDate: r.receivedDate,
    },
  }));
}

export async function countPendingSuggestions(db: Db, userId: string): Promise<number> {
  return (
    (
      await db
        .select({ n: sql<number>`count(*)`.mapWith(Number) })
        .from(emailSuggestions)
        .where(and(eq(emailSuggestions.userId, userId), eq(emailSuggestions.status, "pending")))
    )[0]?.n ?? 0
  );
}

export async function listRecentMessages(
  db: Db,
  userId: string,
  limit = 50,
): Promise<EmailMessage[]> {
  return await db
    .select()
    .from(emailMessages)
    .where(eq(emailMessages.userId, userId))
    .orderBy(desc(emailMessages.receivedDate), desc(emailMessages.createdAt))
    .limit(limit);
}

async function pendingSuggestion(db: Db, userId: string, id: string): Promise<EmailSuggestion> {
  const row = (
    await db
      .select()
      .from(emailSuggestions)
      .where(and(eq(emailSuggestions.id, id), eq(emailSuggestions.userId, userId)))
  )[0];
  if (!row) throw new NotFoundError("Suggestion");
  if (row.status !== "pending") throw new ValidationError("This suggestion was already handled");
  return row;
}

async function decide(db: Db, id: string, status: "approved" | "rejected") {
  await db
    .update(emailSuggestions)
    .set({ status, decidedAt: new Date(), updatedAt: new Date() })
    .where(eq(emailSuggestions.id, id));
}

export async function rejectSuggestion(db: Db, userId: string, id: string) {
  await pendingSuggestion(db, userId, id);
  await decide(db, id, "rejected");
}

/** Edits the user may make before approving. */
export const approvalEditsSchema = z.object({
  companyId: z.string().nullable().optional(),
  companyName: z.string().trim().min(1).max(120).optional(),
  newCompanyTier: z.union(COMPANY_TIERS.map((t) => z.literal(t))).optional(),
  role: z.string().trim().max(200).optional(),
  stage: z.enum(APPLICATION_STAGES).optional(),
  date: z.string().optional(),
});
export type ApprovalEdits = z.infer<typeof approvalEditsSchema>;

/**
 * Applies a suggestion (optionally edited) through the normal repositories — the only way
 * an email ever changes the user's data — then marks it approved.
 */
export async function approveSuggestion(
  db: Db,
  userId: string,
  id: string,
  today: ISODate,
  rawEdits: ApprovalEdits = {},
) {
  const suggestion = await pendingSuggestion(db, userId, id);
  const edits = approvalEditsSchema.parse(rawEdits);
  const p = suggestion.proposed;

  if (p.kind === "create_application") {
    const companyId = edits.companyId !== undefined ? edits.companyId : p.companyId;
    const tier: CompanyTier = edits.newCompanyTier ?? 2;
    const stage = edits.stage ?? p.stage;
    await createApplication(
      db,
      userId,
      {
        companyId: companyId ?? "",
        role: edits.role ?? p.role,
        source: p.source,
        stage,
        appliedDate: stage === "wishlist" ? "" : (edits.date ?? p.date),
      },
      today,
      {
        source: "email_suggestion",
        newCompany: companyId ? undefined : { name: edits.companyName ?? p.companyName, tier },
      },
    );
  } else {
    await moveApplication(
      db,
      userId,
      p.applicationId,
      edits.stage ?? p.toStage,
      Number.MAX_SAFE_INTEGER,
      today,
      "email_suggestion",
    );
  }
  await decide(db, id, "approved");
}
