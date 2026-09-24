import { and, asc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { COMPANY_TIERS } from "@/core/domain";
import type { Db } from "../client";
import { applications, companies } from "../schema";
import { NotFoundError, ValidationError, isUniqueViolation } from "./errors";

export const optionalUrl = (message = "Use a full http(s) link") =>
  z
    .string()
    .trim()
    .default("")
    .transform((v) => (v === "" ? null : v))
    .pipe(z.url({ protocol: /^https?$/, error: message }).nullable());

export const companyInputSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120, "Name is too long"),
  tier: z.union(
    COMPANY_TIERS.map((t) => z.literal(t)),
    { error: "Pick a tier" },
  ),
  website: optionalUrl(),
  notes: z.string().max(20_000).default(""),
});
export type CompanyInput = z.input<typeof companyInputSchema>;
export type Company = typeof companies.$inferSelect;

async function uniqueName<T>(name: string, fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    if (isUniqueViolation(error))
      throw new ValidationError(`You already have a company named "${name}"`);
    throw error;
  }
}

export async function listCompanies(db: Db, userId: string): Promise<Company[]> {
  return await db
    .select()
    .from(companies)
    .where(eq(companies.userId, userId))
    .orderBy(asc(companies.tier), asc(sql`lower(${companies.name})`));
}

export async function getCompany(db: Db, userId: string, id: string): Promise<Company | null> {
  return (
    (
      await db
        .select()
        .from(companies)
        .where(and(eq(companies.id, id), eq(companies.userId, userId)))
    )[0] ?? null
  );
}

export async function createCompany(db: Db, userId: string, raw: CompanyInput): Promise<Company> {
  const input = companyInputSchema.parse(raw);
  return await uniqueName(
    input.name,
    async () =>
      (
        await db
          .insert(companies)
          .values({ userId, ...input })
          .returning()
      )[0],
  );
}

export async function updateCompany(
  db: Db,
  userId: string,
  id: string,
  raw: CompanyInput,
): Promise<Company> {
  const input = companyInputSchema.parse(raw);
  const row = await uniqueName(
    input.name,
    async () =>
      (
        await db
          .update(companies)
          .set({ ...input, updatedAt: new Date() })
          .where(and(eq(companies.id, id), eq(companies.userId, userId)))
          .returning()
      )[0],
  );
  if (!row) throw new NotFoundError("Company");
  return row;
}

export async function deleteCompany(db: Db, userId: string, id: string) {
  const inUse = (
    await db
      .select({ n: sql<number>`count(*)`.mapWith(Number) })
      .from(applications)
      .where(and(eq(applications.companyId, id), eq(applications.userId, userId)))
  )[0];
  if ((inUse?.n ?? 0) > 0) {
    throw new ValidationError("This company still has applications. Delete or move them first.");
  }
  const row = (
    await db
      .delete(companies)
      .where(and(eq(companies.id, id), eq(companies.userId, userId)))
      .returning({ id: companies.id })
  )[0];
  if (!row) throw new NotFoundError("Company");
}
