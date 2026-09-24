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

  beforeEach(async () => {
    db = await openTestDb();
    alice = await createUser(db);
    bob = await createUser(db);
  });

  it("creates companies sorted by tier then name", async () => {
    await createCompany(db, alice, { name: "Zeta", tier: 1 });
    await createCompany(db, alice, { name: "acme", tier: 2, website: "https://acme.example" });
    await createCompany(db, alice, { name: "Beta", tier: 1 });
    expect((await listCompanies(db, alice)).map((c) => [c.name, c.tier])).toEqual([
      ["Beta", 1],
      ["Zeta", 1],
      ["acme", 2],
    ]);
  });

  it("validates input and unique names", async () => {
    await expect(
      async () => await createCompany(db, alice, { name: "", tier: 1 }),
    ).rejects.toThrow();
    await expect(
      async () => await createCompany(db, alice, { name: "x", tier: 4 as never }),
    ).rejects.toThrow();
    await expect(
      async () => await createCompany(db, alice, { name: "x", tier: 1, website: "acme.com" }),
    ).rejects.toThrow();
    await createCompany(db, alice, { name: "Acme", tier: 1 });
    await expect(
      async () => await createCompany(db, alice, { name: "ACME", tier: 2 }),
    ).rejects.toThrow(ValidationError);
    expect((await createCompany(db, bob, { name: "Acme", tier: 3 })).tier).toBe(3);
  });

  it("updates, deletes and keeps users apart", async () => {
    const c = await createCompany(db, alice, { name: "Acme", tier: 1 });
    expect(await getCompany(db, bob, c.id)).toBeNull();
    await expect(
      async () => await updateCompany(db, bob, c.id, { name: "x", tier: 1 }),
    ).rejects.toThrow(NotFoundError);
    await expect(async () => await deleteCompany(db, bob, c.id)).rejects.toThrow(NotFoundError);
    expect(
      await updateCompany(db, alice, c.id, { name: "Acme Corp", tier: 2, notes: "hi" }),
    ).toMatchObject({
      name: "Acme Corp",
      tier: 2,
      website: null,
      notes: "hi",
    });
    await deleteCompany(db, alice, c.id);
    expect(await listCompanies(db, alice)).toEqual([]);
  });
});
