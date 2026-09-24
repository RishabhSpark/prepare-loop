import { beforeEach, describe, expect, it } from "vitest";
import { openTestDb, type Db } from "../client";
import { createUser } from "../test-helpers";
import { createCompany, deleteCompany } from "./companies";
import {
  createContact,
  deleteContact,
  listContacts,
  markContacted,
  updateContact,
} from "./contacts";
import { NotFoundError, ValidationError } from "./errors";

describe("contacts repository", () => {
  let db: Db;
  let alice: string;
  let bob: string;
  let acme: string;

  beforeEach(async () => {
    db = await openTestDb();
    alice = await createUser(db);
    bob = await createUser(db);
    acme = (await createCompany(db, alice, { name: "Acme", tier: 1 })).id;
  });

  it("creates contacts with optional company and details", async () => {
    await createContact(db, alice, {
      name: "Priya",
      companyId: acme,
      role: "Recruiter",
      email: "priya@acme.example",
      linkedinUrl: "https://linkedin.com/in/priya",
    });
    await createContact(db, alice, { name: "alex" });
    expect((await listContacts(db, alice)).map((c) => [c.name, c.companyName, c.email])).toEqual([
      ["alex", null, null],
      ["Priya", "Acme", "priya@acme.example"],
    ]);
    expect((await listContacts(db, alice, { companyId: acme })).map((c) => c.name)).toEqual([
      "Priya",
    ]);
  });

  it("validates input", async () => {
    await expect(async () => await createContact(db, alice, { name: "" })).rejects.toThrow();
    await expect(
      async () => await createContact(db, alice, { name: "x", email: "nope" }),
    ).rejects.toThrow();
    await expect(
      async () => await createContact(db, alice, { name: "x", linkedinUrl: "linkedin" }),
    ).rejects.toThrow();
    const bobs = (await createCompany(db, bob, { name: "Bobco", tier: 1 })).id;
    await expect(
      async () => await createContact(db, alice, { name: "x", companyId: bobs }),
    ).rejects.toThrow(ValidationError);
  });

  it("marks contacted, updates, and survives company deletion", async () => {
    const c = await createContact(db, alice, { name: "Priya", companyId: acme });
    await markContacted(db, alice, c.id, "2026-09-24");
    expect((await listContacts(db, alice))[0]?.lastContactedDate).toBe("2026-09-24");
    await updateContact(db, alice, c.id, {
      name: "Priya S",
      companyId: acme,
      relationship: "Former colleague",
    });
    await deleteCompany(db, alice, acme);
    expect((await listContacts(db, alice))[0]).toMatchObject({
      name: "Priya S",
      companyId: null,
      relationship: "Former colleague",
      lastContactedDate: null,
    });
  });

  it("keeps users apart", async () => {
    const c = await createContact(db, alice, { name: "Priya" });
    expect(await listContacts(db, bob)).toEqual([]);
    await expect(async () => await updateContact(db, bob, c.id, { name: "x" })).rejects.toThrow(
      NotFoundError,
    );
    await expect(async () => await markContacted(db, bob, c.id, "2026-09-24")).rejects.toThrow(
      NotFoundError,
    );
    await expect(async () => await deleteContact(db, bob, c.id)).rejects.toThrow(NotFoundError);
    await deleteContact(db, alice, c.id);
    expect(await listContacts(db, alice)).toEqual([]);
  });
});
