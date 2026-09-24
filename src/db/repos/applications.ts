import { and, asc, desc, eq, max, sql } from "drizzle-orm";
import { z } from "zod";
import { isISODate, type ISODate } from "@/core/dates";
import { APPLICATION_SOURCES, APPLICATION_STAGES, type ApplicationStage } from "@/core/domain";
import { dueFollowUps, reorderColumn, stageMove } from "@/core/pipeline";
import type { Db } from "../client";
import { STAGE_EVENT_SOURCES, applicationStageEvents, applications, companies } from "../schema";
import { createCompany, optionalUrl, type CompanyInput } from "./companies";
import { NotFoundError, ValidationError } from "./errors";

const optionalDate = z
  .string()
  .trim()
  .default("")
  .transform((v) => (v === "" ? null : v))
  .pipe(z.string().refine(isISODate, "Use a valid date").nullable());

export const applicationInputSchema = z.object({
  companyId: z.string().min(1, "Pick a company"),
  role: z.string().trim().min(1, "Role is required").max(200, "Role is too long"),
  source: z.enum(APPLICATION_SOURCES, { error: "Pick a source" }),
  stage: z.enum(APPLICATION_STAGES, { error: "Pick a stage" }),
  appliedDate: optionalDate,
  nextFollowUpDate: optionalDate,
  jobUrl: optionalUrl(),
  notes: z.string().max(20_000).default(""),
});
export type ApplicationInput = z.input<typeof applicationInputSchema>;
export type Application = typeof applications.$inferSelect;
export type StageEvent = typeof applicationStageEvents.$inferSelect;
export type EventSource = (typeof STAGE_EVENT_SOURCES)[number];

export type ApplicationWithCompany = Application & { companyName: string; companyTier: number };

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type DbOrTx = Db | Tx;

function assertOwnCompany(db: DbOrTx, userId: string, companyId: string) {
  const row = db
    .select({ id: companies.id })
    .from(companies)
    .where(and(eq(companies.id, companyId), eq(companies.userId, userId)))
    .get();
  if (!row) throw new ValidationError("Unknown company");
}

function nextPosition(db: DbOrTx, userId: string, stage: ApplicationStage) {
  const last = db
    .select({ value: max(applications.boardPosition) })
    .from(applications)
    .where(and(eq(applications.userId, userId), eq(applications.stage, stage)))
    .get();
  return (last?.value ?? -1) + 1;
}

const selectWithCompany = {
  application: applications,
  companyName: companies.name,
  companyTier: companies.tier,
};

export function listApplications(db: Db, userId: string): ApplicationWithCompany[] {
  return db
    .select(selectWithCompany)
    .from(applications)
    .innerJoin(companies, eq(companies.id, applications.companyId))
    .where(eq(applications.userId, userId))
    .orderBy(asc(applications.stage), asc(applications.boardPosition), asc(applications.createdAt))
    .all()
    .map((r) => ({ ...r.application, companyName: r.companyName, companyTier: r.companyTier }));
}

export function getApplication(db: Db, userId: string, id: string): ApplicationWithCompany | null {
  const r = db
    .select(selectWithCompany)
    .from(applications)
    .innerJoin(companies, eq(companies.id, applications.companyId))
    .where(and(eq(applications.id, id), eq(applications.userId, userId)))
    .get();
  return r ? { ...r.application, companyName: r.companyName, companyTier: r.companyTier } : null;
}

export function listStageEvents(db: Db, userId: string, applicationId: string): StageEvent[] {
  return db
    .select()
    .from(applicationStageEvents)
    .where(
      and(
        eq(applicationStageEvents.applicationId, applicationId),
        eq(applicationStageEvents.userId, userId),
      ),
    )
    .orderBy(desc(applicationStageEvents.at), desc(sql`rowid`))
    .all();
}

export function countApplicationsByCompany(db: Db, userId: string): Map<string, number> {
  const rows = db
    .select({ companyId: applications.companyId, n: sql<number>`count(*)` })
    .from(applications)
    .where(eq(applications.userId, userId))
    .groupBy(applications.companyId)
    .all();
  return new Map(rows.map((r) => [r.companyId, r.n]));
}

/**
 * Creates an application (optionally creating its company in the same step). Starting
 * past the wishlist without an applied date records today as the applied date.
 */
export function createApplication(
  db: Db,
  userId: string,
  raw: ApplicationInput,
  today: ISODate,
  options: { newCompany?: CompanyInput; source?: EventSource } = {},
): Application {
  return db.transaction((tx) => {
    let companyId = raw.companyId;
    if (options.newCompany) {
      companyId = createCompany(tx as unknown as Db, userId, options.newCompany).id;
    }
    const input = applicationInputSchema.parse({ ...raw, companyId });
    assertOwnCompany(tx, userId, input.companyId);
    const { appliedDate } = stageMove(
      { stage: "wishlist", appliedDate: input.appliedDate },
      input.stage,
      today,
    );
    const app = tx
      .insert(applications)
      .values({
        userId,
        ...input,
        appliedDate,
        boardPosition: nextPosition(tx, userId, input.stage),
      })
      .returning()
      .get();
    tx.insert(applicationStageEvents)
      .values({
        userId,
        applicationId: app.id,
        fromStage: null,
        toStage: app.stage,
        source: options.source ?? "manual",
      })
      .run();
    return app;
  });
}

function ownedApplication(db: DbOrTx, userId: string, id: string) {
  const row = db
    .select()
    .from(applications)
    .where(and(eq(applications.id, id), eq(applications.userId, userId)))
    .get();
  if (!row) throw new NotFoundError("Application");
  return row;
}

export function updateApplication(
  db: Db,
  userId: string,
  id: string,
  raw: ApplicationInput,
  today: ISODate,
  source: EventSource = "manual",
): Application {
  const input = applicationInputSchema.parse(raw);
  return db.transaction((tx) => {
    const existing = ownedApplication(tx, userId, id);
    assertOwnCompany(tx, userId, input.companyId);
    const move = stageMove(
      { stage: existing.stage, appliedDate: input.appliedDate },
      input.stage,
      today,
    );
    const row = tx
      .update(applications)
      .set({
        ...input,
        appliedDate: move.appliedDate,
        boardPosition: move.event ? nextPosition(tx, userId, input.stage) : existing.boardPosition,
        updatedAt: new Date(),
      })
      .where(eq(applications.id, id))
      .returning()
      .get();
    if (move.event) {
      tx.insert(applicationStageEvents)
        .values({ userId, applicationId: id, ...move.event, source })
        .run();
    }
    return row;
  });
}

/** Moves a card on the board: to `toStage`, at `toIndex` within that column. */
export function moveApplication(
  db: Db,
  userId: string,
  id: string,
  toStage: ApplicationStage,
  toIndex: number,
  today: ISODate,
  source: EventSource = "manual",
) {
  if (!APPLICATION_STAGES.includes(toStage)) throw new ValidationError("Unknown stage");
  db.transaction((tx) => {
    const app = ownedApplication(tx, userId, id);
    const move = stageMove(app, toStage, today);
    const column = tx
      .select({ id: applications.id })
      .from(applications)
      .where(and(eq(applications.userId, userId), eq(applications.stage, toStage)))
      .orderBy(asc(applications.boardPosition), asc(applications.createdAt))
      .all()
      .map((r) => r.id);
    const order = reorderColumn(column, id, toIndex);
    order.forEach((appId, position) => {
      tx.update(applications)
        .set(
          appId === id
            ? {
                stage: toStage,
                boardPosition: position,
                appliedDate: move.appliedDate,
                updatedAt: new Date(),
              }
            : { boardPosition: position },
        )
        .where(eq(applications.id, appId))
        .run();
    });
    if (move.event) {
      tx.insert(applicationStageEvents)
        .values({ userId, applicationId: id, ...move.event, source })
        .run();
    }
  });
}

/** Sets (or clears) the next follow-up date. */
export function setFollowUp(db: Db, userId: string, id: string, date: ISODate | null) {
  if (date !== null && !isISODate(date)) throw new ValidationError("Use a valid date");
  ownedApplication(db, userId, id);
  db.update(applications)
    .set({ nextFollowUpDate: date, updatedAt: new Date() })
    .where(eq(applications.id, id))
    .run();
}

export function deleteApplication(db: Db, userId: string, id: string) {
  const row = db
    .delete(applications)
    .where(and(eq(applications.id, id), eq(applications.userId, userId)))
    .returning({ id: applications.id })
    .get();
  if (!row) throw new NotFoundError("Application");
}

export function countDueFollowUps(db: Db, userId: string, today: ISODate): number {
  return dueFollowUps(listApplications(db, userId), today).length;
}

/** Every stage each application has been in, keyed by application id. */
export function stageHistories(db: Db, userId: string): Map<string, ApplicationStage[]> {
  const map = new Map<string, ApplicationStage[]>();
  for (const e of db
    .select({
      applicationId: applicationStageEvents.applicationId,
      toStage: applicationStageEvents.toStage,
    })
    .from(applicationStageEvents)
    .where(eq(applicationStageEvents.userId, userId))
    .all()) {
    map.set(e.applicationId, [...(map.get(e.applicationId) ?? []), e.toStage]);
  }
  return map;
}

/** Every stage change the user has recorded (for weekly summaries). */
export function listAllStageEvents(db: Db, userId: string) {
  return db
    .select({
      at: applicationStageEvents.at,
      fromStage: applicationStageEvents.fromStage,
      toStage: applicationStageEvents.toStage,
    })
    .from(applicationStageEvents)
    .where(eq(applicationStageEvents.userId, userId))
    .all();
}
