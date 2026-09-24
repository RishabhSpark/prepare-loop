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

  beforeEach(() => {
    db = openTestDb();
    alice = createUser(db);
    bob = createUser(db);
    acme = createCompany(db, alice, { name: "Acme", tier: 1 }).id;
  });

  it("creates contacts with optional company and details", () => {
    createContact(db, alice, {
      name: "Priya",
      companyId: acme,
      role: "Recruiter",
      email: "priya@acme.example",
      linkedinUrl: "https://linkedin.com/in/priya",
    });
    createContact(db, alice, { name: "alex" });
    expect(listContacts(db, alice).map((c) => [c.name, c.companyName, c.email])).toEqual([
      ["alex", null, null],
      ["Priya", "Acme", "priya@acme.example"],
    ]);
    expect(listContacts(db, alice, { companyId: acme }).map((c) => c.name)).toEqual(["Priya"]);
  });

  it("validates input", () => {
    expect(() => createContact(db, alice, { name: "" })).toThrow();
    expect(() => createContact(db, alice, { name: "x", email: "nope" })).toThrow();
    expect(() => createContact(db, alice, { name: "x", linkedinUrl: "linkedin" })).toThrow();
    const bobs = createCompany(db, bob, { name: "Bobco", tier: 1 }).id;
    expect(() => createContact(db, alice, { name: "x", companyId: bobs })).toThrow(ValidationError);
  });

  it("marks contacted, updates, and survives company deletion", () => {
    const c = createContact(db, alice, { name: "Priya", companyId: acme });
    markContacted(db, alice, c.id, "2026-09-24");
    expect(listContacts(db, alice)[0]?.lastContactedDate).toBe("2026-09-24");
    updateContact(db, alice, c.id, {
      name: "Priya S",
      companyId: acme,
      relationship: "Former colleague",
    });
    deleteCompany(db, alice, acme);
    expect(listContacts(db, alice)[0]).toMatchObject({
      name: "Priya S",
      companyId: null,
      relationship: "Former colleague",
      lastContactedDate: null,
    });
  });

  it("keeps users apart", () => {
    const c = createContact(db, alice, { name: "Priya" });
    expect(listContacts(db, bob)).toEqual([]);
    expect(() => updateContact(db, bob, c.id, { name: "x" })).toThrow(NotFoundError);
    expect(() => markContacted(db, bob, c.id, "2026-09-24")).toThrow(NotFoundError);
    expect(() => deleteContact(db, bob, c.id)).toThrow(NotFoundError);
    deleteContact(db, alice, c.id);
    expect(listContacts(db, alice)).toEqual([]);
  });
});
