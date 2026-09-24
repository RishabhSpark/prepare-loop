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

  beforeEach(async () => {
    db = await openTestDb();
    alice = await createUser(db);
    bob = await createUser(db);
    const acme = (await createCompany(db, alice, { name: "Acme", tier: 1 })).id;
    app = (
      await createApplication(
        db,
        alice,
        { companyId: acme, role: "SWE", source: "referral", stage: "offer" },
        "2026-09-24",
      )
    ).id;
  });

  it("creates one validated offer per application", async () => {
    await createOffer(db, alice, {
      applicationId: app,
      currency: "usd",
      base: 150000,
      equityTotal: 200000,
      equityVestingYears: 4,
      deadlineDate: "2026-10-01",
    });
    expect((await listOffers(db, alice))[0]).toMatchObject({
      companyName: "Acme",
      role: "SWE",
      currency: "USD",
      bonus: 0,
      deadlineDate: "2026-10-01",
    });
    await expect(
      async () => await createOffer(db, alice, { applicationId: app, currency: "USD", base: 1 }),
    ).rejects.toThrow(ValidationError);
  });

  it("rejects bad amounts, currencies and equity without vesting", async () => {
    const base = { applicationId: app, currency: "USD", base: 100 };
    await expect(
      async () => await createOffer(db, alice, { ...base, currency: "dollars" }),
    ).rejects.toThrow();
    await expect(async () => await createOffer(db, alice, { ...base, base: -1 })).rejects.toThrow();
    await expect(
      async () => await createOffer(db, alice, { ...base, bonus: 1.5 }),
    ).rejects.toThrow();
    await expect(
      async () => await createOffer(db, alice, { ...base, equityTotal: 1000 }),
    ).rejects.toThrow(/vesting/);
  });

  it("updates, deletes and keeps users apart", async () => {
    const o = await createOffer(db, alice, { applicationId: app, currency: "USD", base: 100 });
    expect(await listOffers(db, bob)).toEqual([]);
    await expect(
      async () => await createOffer(db, bob, { applicationId: app, currency: "USD", base: 1 }),
    ).rejects.toThrow(ValidationError);
    await expect(
      async () =>
        await updateOffer(db, bob, o.id, { applicationId: app, currency: "USD", base: 1 }),
    ).rejects.toThrow();
    expect(
      (await updateOffer(db, alice, o.id, { applicationId: app, currency: "EUR", base: 120 }))
        .currency,
    ).toBe("EUR");
    await expect(async () => await deleteOffer(db, bob, o.id)).rejects.toThrow(NotFoundError);
    await deleteOffer(db, alice, o.id);
    expect(await listOffers(db, alice)).toEqual([]);
  });
});
