import { and, asc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { isISODate, type ISODate } from "@/core/dates";
import type { Db } from "../client";
import { companies, contacts } from "../schema";
import { optionalUrl } from "./companies";
import { NotFoundError, ValidationError } from "./errors";

const blankToNull = z
  .string()
  .trim()
  .default("")
  .transform((v) => (v === "" ? null : v));

export const contactInputSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120, "Name is too long"),
  companyId: blankToNull,
  role: z.string().trim().max(120).default(""),
  relationship: z.string().trim().max(120).default(""),
  email: blankToNull.pipe(z.email("Use a valid email").nullable()),
  linkedinUrl: optionalUrl("Use a full LinkedIn URL"),
  lastContactedDate: blankToNull.pipe(z.string().refine(isISODate, "Use a valid date").nullable()),
  notes: z.string().max(20_000).default(""),
});
export type ContactInput = z.input<typeof contactInputSchema>;
export type Contact = typeof contacts.$inferSelect;
export type ContactWithCompany = Contact & { companyName: string | null };

async function assertOwnCompany(db: Db, userId: string, companyId: string | null) {
  if (companyId === null) return;
  const row = (
    await db
      .select({ id: companies.id })
      .from(companies)
      .where(and(eq(companies.id, companyId), eq(companies.userId, userId)))
  )[0];
  if (!row) throw new ValidationError("Unknown company");
}

export async function listContacts(
  db: Db,
  userId: string,
  { companyId }: { companyId?: string } = {},
): Promise<ContactWithCompany[]> {
  return (
    await db
      .select({ contact: contacts, companyName: companies.name })
      .from(contacts)
      .leftJoin(companies, eq(companies.id, contacts.companyId))
      .where(
        and(eq(contacts.userId, userId), companyId ? eq(contacts.companyId, companyId) : undefined),
      )
      .orderBy(asc(sql`lower(${contacts.name})`))
  ).map((r) => ({ ...r.contact, companyName: r.companyName }));
}

export async function createContact(db: Db, userId: string, raw: ContactInput): Promise<Contact> {
  const input = contactInputSchema.parse(raw);
  await assertOwnCompany(db, userId, input.companyId);
  return (
    await db
      .insert(contacts)
      .values({ userId, ...input })
      .returning()
  )[0];
}

export async function updateContact(
  db: Db,
  userId: string,
  id: string,
  raw: ContactInput,
): Promise<Contact> {
  const input = contactInputSchema.parse(raw);
  await assertOwnCompany(db, userId, input.companyId);
  const row = (
    await db
      .update(contacts)
      .set({ ...input, updatedAt: new Date() })
      .where(and(eq(contacts.id, id), eq(contacts.userId, userId)))
      .returning()
  )[0];
  if (!row) throw new NotFoundError("Contact");
  return row;
}

export async function markContacted(db: Db, userId: string, id: string, date: ISODate) {
  if (!isISODate(date)) throw new ValidationError("Use a valid date");
  const row = (
    await db
      .update(contacts)
      .set({ lastContactedDate: date, updatedAt: new Date() })
      .where(and(eq(contacts.id, id), eq(contacts.userId, userId)))
      .returning({ id: contacts.id })
  )[0];
  if (!row) throw new NotFoundError("Contact");
}

export async function deleteContact(db: Db, userId: string, id: string) {
  const row = (
    await db
      .delete(contacts)
      .where(and(eq(contacts.id, id), eq(contacts.userId, userId)))
      .returning({ id: contacts.id })
  )[0];
  if (!row) throw new NotFoundError("Contact");
}
