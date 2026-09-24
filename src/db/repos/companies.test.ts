import { beforeEach, describe, expect, it } from "vitest";
import { openTestDb, type Db } from "../client";
import { createUser } from "../test-helpers";
import {
  createCompany,
  deleteCompany,
  getCompany,
  listCompanies,
  updateCompany,
} from "./companies";
import { NotFoundError, ValidationError } from "./errors";

describe("companies repository", () => {
  let db: Db;
  let alice: string;
  let bob: string;

  beforeEach(() => {
    db = openTestDb();
    alice = createUser(db);
    bob = createUser(db);
  });

  it("creates companies sorted by tier then name", () => {
    createCompany(db, alice, { name: "Zeta", tier: 1 });
    createCompany(db, alice, { name: "acme", tier: 2, website: "https://acme.example" });
    createCompany(db, alice, { name: "Beta", tier: 1 });
    expect(listCompanies(db, alice).map((c) => [c.name, c.tier])).toEqual([
      ["Beta", 1],
      ["Zeta", 1],
      ["acme", 2],
    ]);
  });

  it("validates input and unique names", () => {
    expect(() => createCompany(db, alice, { name: "", tier: 1 })).toThrow();
    expect(() => createCompany(db, alice, { name: "x", tier: 4 as never })).toThrow();
    expect(() => createCompany(db, alice, { name: "x", tier: 1, website: "acme.com" })).toThrow();
    createCompany(db, alice, { name: "Acme", tier: 1 });
    expect(() => createCompany(db, alice, { name: "ACME", tier: 2 })).toThrow(ValidationError);
    expect(createCompany(db, bob, { name: "Acme", tier: 3 }).tier).toBe(3);
  });

  it("updates, deletes and keeps users apart", () => {
    const c = createCompany(db, alice, { name: "Acme", tier: 1 });
    expect(getCompany(db, bob, c.id)).toBeNull();
    expect(() => updateCompany(db, bob, c.id, { name: "x", tier: 1 })).toThrow(NotFoundError);
    expect(() => deleteCompany(db, bob, c.id)).toThrow(NotFoundError);
    expect(
      updateCompany(db, alice, c.id, { name: "Acme Corp", tier: 2, notes: "hi" }),
    ).toMatchObject({
      name: "Acme Corp",
      tier: 2,
      website: null,
      notes: "hi",
    });
    deleteCompany(db, alice, c.id);
    expect(listCompanies(db, alice)).toEqual([]);
  });
});
