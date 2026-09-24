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

function assertOwnCompany(db: Db, userId: string, companyId: string | null) {
  if (companyId === null) return;
  const row = db
    .select({ id: companies.id })
    .from(companies)
    .where(and(eq(companies.id, companyId), eq(companies.userId, userId)))
    .get();
  if (!row) throw new ValidationError("Unknown company");
}

export function listContacts(
  db: Db,
  userId: string,
  { companyId }: { companyId?: string } = {},
): ContactWithCompany[] {
  return db
    .select({ contact: contacts, companyName: companies.name })
    .from(contacts)
    .leftJoin(companies, eq(companies.id, contacts.companyId))
    .where(
      and(eq(contacts.userId, userId), companyId ? eq(contacts.companyId, companyId) : undefined),
    )
    .orderBy(asc(sql`lower(${contacts.name})`))
    .all()
    .map((r) => ({ ...r.contact, companyName: r.companyName }));
}

export function createContact(db: Db, userId: string, raw: ContactInput): Contact {
  const input = contactInputSchema.parse(raw);
  assertOwnCompany(db, userId, input.companyId);
  return db
    .insert(contacts)
    .values({ userId, ...input })
    .returning()
    .get();
}

export function updateContact(db: Db, userId: string, id: string, raw: ContactInput): Contact {
  const input = contactInputSchema.parse(raw);
  assertOwnCompany(db, userId, input.companyId);
  const row = db
    .update(contacts)
    .set({ ...input, updatedAt: new Date() })
    .where(and(eq(contacts.id, id), eq(contacts.userId, userId)))
    .returning()
    .get();
  if (!row) throw new NotFoundError("Contact");
  return row;
}

export function markContacted(db: Db, userId: string, id: string, date: ISODate) {
  if (!isISODate(date)) throw new ValidationError("Use a valid date");
  const row = db
    .update(contacts)
    .set({ lastContactedDate: date, updatedAt: new Date() })
    .where(and(eq(contacts.id, id), eq(contacts.userId, userId)))
    .returning({ id: contacts.id })
    .get();
  if (!row) throw new NotFoundError("Contact");
}

export function deleteContact(db: Db, userId: string, id: string) {
  const row = db
    .delete(contacts)
    .where(and(eq(contacts.id, id), eq(contacts.userId, userId)))
    .returning({ id: contacts.id })
    .get();
  if (!row) throw new NotFoundError("Contact");
}
