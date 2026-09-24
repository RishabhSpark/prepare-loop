import { and, asc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { COMPANY_TIERS } from "@/core/domain";
import type { Db } from "../client";
import { companies } from "../schema";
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

function uniqueName<T>(name: string, fn: () => T): T {
  try {
    return fn();
  } catch (error) {
    if (isUniqueViolation(error))
      throw new ValidationError(`You already have a company named "${name}"`);
    throw error;
  }
}

export function listCompanies(db: Db, userId: string): Company[] {
  return db
    .select()
    .from(companies)
    .where(eq(companies.userId, userId))
    .orderBy(asc(companies.tier), asc(sql`lower(${companies.name})`))
    .all();
}

export function getCompany(db: Db, userId: string, id: string): Company | null {
  return (
    db
      .select()
      .from(companies)
      .where(and(eq(companies.id, id), eq(companies.userId, userId)))
      .get() ?? null
  );
}

export function createCompany(db: Db, userId: string, raw: CompanyInput): Company {
  const input = companyInputSchema.parse(raw);
  return uniqueName(input.name, () =>
    db
      .insert(companies)
      .values({ userId, ...input })
      .returning()
      .get(),
  );
}

export function updateCompany(db: Db, userId: string, id: string, raw: CompanyInput): Company {
  const input = companyInputSchema.parse(raw);
  const row = uniqueName(input.name, () =>
    db
      .update(companies)
      .set({ ...input, updatedAt: new Date() })
      .where(and(eq(companies.id, id), eq(companies.userId, userId)))
      .returning()
      .get(),
  );
  if (!row) throw new NotFoundError("Company");
  return row;
}

export function deleteCompany(db: Db, userId: string, id: string) {
  try {
    const row = db
      .delete(companies)
      .where(and(eq(companies.id, id), eq(companies.userId, userId)))
      .returning({ id: companies.id })
      .get();
    if (!row) throw new NotFoundError("Company");
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      String((error as { code: unknown }).code).startsWith("SQLITE_CONSTRAINT_FOREIGNKEY")
    ) {
      throw new ValidationError("This company still has applications. Delete or move them first.");
    }
    throw error;
  }
}
