import { beforeEach, describe, expect, it } from "vitest";
import { openTestDb, type Db } from "../client";
import { createUser } from "../test-helpers";
import { createApplication } from "./applications";
import { createCompany } from "./companies";
import { NotFoundError, ValidationError } from "./errors";
import { createOffer, deleteOffer, listOffers, updateOffer } from "./offers";

describe("offers repository", () => {
  let db: Db;
  let alice: string;
  let bob: string;
  let app: string;

  beforeEach(() => {
    db = openTestDb();
    alice = createUser(db);
    bob = createUser(db);
    const acme = createCompany(db, alice, { name: "Acme", tier: 1 }).id;
    app = createApplication(
      db,
      alice,
      { companyId: acme, role: "SWE", source: "referral", stage: "offer" },
      "2026-09-24",
    ).id;
  });

  it("creates one validated offer per application", () => {
    createOffer(db, alice, {
      applicationId: app,
      currency: "usd",
      base: 150000,
      equityTotal: 200000,
      equityVestingYears: 4,
      deadlineDate: "2026-10-01",
    });
    expect(listOffers(db, alice)[0]).toMatchObject({
      companyName: "Acme",
      role: "SWE",
      currency: "USD",
      bonus: 0,
      deadlineDate: "2026-10-01",
    });
    expect(() => createOffer(db, alice, { applicationId: app, currency: "USD", base: 1 })).toThrow(
      ValidationError,
    );
  });

  it("rejects bad amounts, currencies and equity without vesting", () => {
    const base = { applicationId: app, currency: "USD", base: 100 };
    expect(() => createOffer(db, alice, { ...base, currency: "dollars" })).toThrow();
    expect(() => createOffer(db, alice, { ...base, base: -1 })).toThrow();
    expect(() => createOffer(db, alice, { ...base, bonus: 1.5 })).toThrow();
    expect(() => createOffer(db, alice, { ...base, equityTotal: 1000 })).toThrow(/vesting/);
  });

  it("updates, deletes and keeps users apart", () => {
    const o = createOffer(db, alice, { applicationId: app, currency: "USD", base: 100 });
    expect(listOffers(db, bob)).toEqual([]);
    expect(() => createOffer(db, bob, { applicationId: app, currency: "USD", base: 1 })).toThrow(
      ValidationError,
    );
    expect(() =>
      updateOffer(db, bob, o.id, { applicationId: app, currency: "USD", base: 1 }),
    ).toThrow();
    expect(
      updateOffer(db, alice, o.id, { applicationId: app, currency: "EUR", base: 120 }).currency,
    ).toBe("EUR");
    expect(() => deleteOffer(db, bob, o.id)).toThrow(NotFoundError);
    deleteOffer(db, alice, o.id);
    expect(listOffers(db, alice)).toEqual([]);
  });
});
