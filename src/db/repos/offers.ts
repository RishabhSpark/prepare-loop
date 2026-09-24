import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { isISODate } from "@/core/dates";
import type { Db } from "../client";
import { applications, companies, offers } from "../schema";
import { NotFoundError, ValidationError, isUniqueViolation } from "./errors";

const money = z.int("Use whole amounts").min(0, "Amounts can't be negative").max(1e12);

export const offerInputSchema = z
  .object({
    applicationId: z.string().min(1, "Pick an application"),
    currency: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{3}$/, "Use a 3-letter currency code, e.g. USD"),
    base: money,
    bonus: money.default(0),
    equityTotal: money.default(0),
    equityVestingYears: z.int().min(0).max(10).default(0),
    signOn: money.default(0),
    otherNotes: z.string().max(20_000).default(""),
    deadlineDate: z
      .string()
      .trim()
      .default("")
      .transform((v) => (v === "" ? null : v))
      .pipe(z.string().refine(isISODate, "Use a valid date").nullable()),
  })
  .refine((o) => o.equityTotal === 0 || o.equityVestingYears > 0, {
    message: "Set the vesting period for the equity",
    path: ["equityVestingYears"],
  });
export type OfferInput = z.input<typeof offerInputSchema>;
export type Offer = typeof offers.$inferSelect & { companyName: string; role: string };

async function assertOwnApplication(db: Db, userId: string, applicationId: string) {
  const row = (
    await db
      .select({ id: applications.id })
      .from(applications)
      .where(and(eq(applications.id, applicationId), eq(applications.userId, userId)))
  )[0];
  if (!row) throw new ValidationError("Unknown application");
}

async function oneOfferPerApplication<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    if (isUniqueViolation(error))
      throw new ValidationError("That application already has an offer");
    throw error;
  }
}

export async function listOffers(db: Db, userId: string): Promise<Offer[]> {
  return (
    await db
      .select({ offer: offers, companyName: companies.name, role: applications.role })
      .from(offers)
      .innerJoin(applications, eq(applications.id, offers.applicationId))
      .innerJoin(companies, eq(companies.id, applications.companyId))
      .where(eq(offers.userId, userId))
      .orderBy(asc(offers.createdAt))
  ).map((r) => ({ ...r.offer, companyName: r.companyName, role: r.role }));
}

export async function createOffer(db: Db, userId: string, raw: OfferInput) {
  const input = offerInputSchema.parse(raw);
  await assertOwnApplication(db, userId, input.applicationId);
  return await oneOfferPerApplication(
    async () =>
      (
        await db
          .insert(offers)
          .values({ userId, ...input })
          .returning()
      )[0],
  );
}

export async function updateOffer(db: Db, userId: string, id: string, raw: OfferInput) {
  const input = offerInputSchema.parse(raw);
  await assertOwnApplication(db, userId, input.applicationId);
  const row = await oneOfferPerApplication(
    async () =>
      (
        await db
          .update(offers)
          .set({ ...input, updatedAt: new Date() })
          .where(and(eq(offers.id, id), eq(offers.userId, userId)))
          .returning()
      )[0],
  );
  if (!row) throw new NotFoundError("Offer");
  return row;
}

export async function deleteOffer(db: Db, userId: string, id: string) {
  const row = (
    await db
      .delete(offers)
      .where(and(eq(offers.id, id), eq(offers.userId, userId)))
      .returning({ id: offers.id })
  )[0];
  if (!row) throw new NotFoundError("Offer");
}
