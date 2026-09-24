import { beforeEach, describe, expect, it } from "vitest";
import { openTestDb, type Db } from "../client";
import { createUser } from "../test-helpers";
import {
  countApplicationsByCompany,
  countDueFollowUps,
  createApplication,
  deleteApplication,
  getApplication,
  listApplications,
  listStageEvents,
  moveApplication,
  setFollowUp,
  updateApplication,
  type ApplicationInput,
} from "./applications";
import { createCompany, deleteCompany, listCompanies } from "./companies";
import { NotFoundError, ValidationError } from "./errors";

const today = "2026-09-24";

describe("applications repository", () => {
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

  const input = (extra: Partial<ApplicationInput> = {}): ApplicationInput => ({
    companyId: acme,
    role: "Backend Engineer",
    source: "referral",
    stage: "wishlist",
    ...extra,
  });
  const create = async (extra: Partial<ApplicationInput> = {}) =>
    await createApplication(db, alice, input(extra), today);
  const stages = async () =>
    (await listStageEvents(db, alice, (await listApplications(db, alice))[0]!.id)).map((e) => [
      e.fromStage,
      e.toStage,
    ]);

  it("creates an application with its first history event", async () => {
    const app = await create();
    expect(await getApplication(db, alice, app.id)).toMatchObject({
      companyName: "Acme",
      companyTier: 1,
      stage: "wishlist",
      appliedDate: null,
      boardPosition: 0,
    });
    expect(
      (await listStageEvents(db, alice, app.id)).map((e) => [e.fromStage, e.toStage, e.source]),
    ).toEqual([[null, "wishlist", "manual"]]);
  });

  it("fills the applied date when created past the wishlist", async () => {
    expect((await create({ stage: "applied" })).appliedDate).toBe(today);
    expect((await create({ stage: "applied", appliedDate: "2026-09-01" })).appliedDate).toBe(
      "2026-09-01",
    );
  });

  it("can create the company in the same step", async () => {
    const app = await createApplication(db, alice, input({ companyId: "" }), today, {
      newCompany: { name: "Globex", tier: 2 },
    });
    expect((await getApplication(db, alice, app.id))?.companyName).toBe("Globex");
    expect((await listCompanies(db, alice)).map((c) => c.name)).toEqual(["Acme", "Globex"]);
  });

  it("validates input and company ownership", async () => {
    await expect(async () => await create({ role: "" })).rejects.toThrow();
    await expect(async () => await create({ stage: "hired" as never })).rejects.toThrow();
    await expect(async () => await create({ appliedDate: "2026-02-31" })).rejects.toThrow();
    await expect(async () => await create({ jobUrl: "jobs" })).rejects.toThrow();
    const bobs = (await createCompany(db, bob, { name: "Bobco", tier: 1 })).id;
    await expect(async () => await create({ companyId: bobs })).rejects.toThrow(ValidationError);
  });

  it("records stage history on moves and keeps board order", async () => {
    const a = await create({ stage: "applied", appliedDate: "2026-09-01" });
    const b = await create({ stage: "applied", role: "B" });
    const c = await create({ stage: "wishlist", role: "C" });

    await moveApplication(db, alice, c.id, "applied", 0, today);
    const applied = (await listApplications(db, alice)).filter((x) => x.stage === "applied");
    expect(applied.map((x) => x.role)).toEqual(["C", "Backend Engineer", "B"]);
    expect((await getApplication(db, alice, c.id))?.appliedDate).toBe(today);
    expect((await listStageEvents(db, alice, c.id)).map((e) => e.toStage)).toEqual([
      "applied",
      "wishlist",
    ]);

    // Reordering within a column records no event.
    await moveApplication(db, alice, b.id, "applied", 0, today);
    expect(await listStageEvents(db, alice, b.id)).toHaveLength(1);
    expect(
      (await listApplications(db, alice)).filter((x) => x.stage === "applied").map((x) => x.role),
    ).toEqual(["B", "C", "Backend Engineer"]);

    await moveApplication(db, alice, a.id, "technical_screen", 0, today, "email_suggestion");
    expect((await listStageEvents(db, alice, a.id))[0]).toMatchObject({
      fromStage: "applied",
      toStage: "technical_screen",
      source: "email_suggestion",
    });
  });

  it("records a stage change made through the edit form", async () => {
    const app = await create();
    await updateApplication(
      db,
      alice,
      app.id,
      input({ stage: "recruiter_screen", notes: "call on Monday" }),
      today,
    );
    expect(await getApplication(db, alice, app.id)).toMatchObject({
      stage: "recruiter_screen",
      appliedDate: today,
      notes: "call on Monday",
    });
    expect(await stages()).toEqual([
      ["wishlist", "recruiter_screen"],
      [null, "wishlist"],
    ]);
    await updateApplication(
      db,
      alice,
      app.id,
      input({ stage: "recruiter_screen", role: "Staff" }),
      today,
    );
    expect(await stages()).toHaveLength(2);
  });

  it("sets follow-ups, counts by company, and blocks deleting companies in use", async () => {
    const app = await create();
    await setFollowUp(db, alice, app.id, "2026-09-30");
    expect(await countDueFollowUps(db, alice, today)).toBe(0);
    expect(await countDueFollowUps(db, alice, "2026-09-30")).toBe(1);
    expect(await countDueFollowUps(db, bob, "2026-09-30")).toBe(0);
    expect((await getApplication(db, alice, app.id))?.nextFollowUpDate).toBe("2026-09-30");
    await setFollowUp(db, alice, app.id, null);
    expect((await getApplication(db, alice, app.id))?.nextFollowUpDate).toBeNull();
    expect((await countApplicationsByCompany(db, alice)).get(acme)).toBe(1);
    await expect(async () => await deleteCompany(db, alice, acme)).rejects.toThrow(ValidationError);
    await deleteApplication(db, alice, app.id);
    expect(await listStageEvents(db, alice, app.id)).toEqual([]);
    await deleteCompany(db, alice, acme);
  });

  it("keeps users apart", async () => {
    const app = await create();
    expect(await listApplications(db, bob)).toEqual([]);
    expect(await getApplication(db, bob, app.id)).toBeNull();
    expect(await listStageEvents(db, bob, app.id)).toEqual([]);
    await expect(
      async () => await moveApplication(db, bob, app.id, "applied", 0, today),
    ).rejects.toThrow(NotFoundError);
    await expect(
      async () => await updateApplication(db, bob, app.id, input(), today),
    ).rejects.toThrow(NotFoundError);
    await expect(async () => await setFollowUp(db, bob, app.id, today)).rejects.toThrow(
      NotFoundError,
    );
    await expect(async () => await deleteApplication(db, bob, app.id)).rejects.toThrow(
      NotFoundError,
    );
  });
});
