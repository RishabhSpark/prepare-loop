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

  beforeEach(() => {
    db = openTestDb();
    alice = createUser(db);
    bob = createUser(db);
    acme = createCompany(db, alice, { name: "Acme", tier: 1 }).id;
  });

  const input = (extra: Partial<ApplicationInput> = {}): ApplicationInput => ({
    companyId: acme,
    role: "Backend Engineer",
    source: "referral",
    stage: "wishlist",
    ...extra,
  });
  const create = (extra: Partial<ApplicationInput> = {}) =>
    createApplication(db, alice, input(extra), today);
  const stages = () =>
    listStageEvents(db, alice, listApplications(db, alice)[0]!.id).map((e) => [
      e.fromStage,
      e.toStage,
    ]);

  it("creates an application with its first history event", () => {
    const app = create();
    expect(getApplication(db, alice, app.id)).toMatchObject({
      companyName: "Acme",
      companyTier: 1,
      stage: "wishlist",
      appliedDate: null,
      boardPosition: 0,
    });
    expect(
      listStageEvents(db, alice, app.id).map((e) => [e.fromStage, e.toStage, e.source]),
    ).toEqual([[null, "wishlist", "manual"]]);
  });

  it("fills the applied date when created past the wishlist", () => {
    expect(create({ stage: "applied" }).appliedDate).toBe(today);
    expect(create({ stage: "applied", appliedDate: "2026-09-01" }).appliedDate).toBe("2026-09-01");
  });

  it("can create the company in the same step", () => {
    const app = createApplication(db, alice, input({ companyId: "" }), today, {
      newCompany: { name: "Globex", tier: 2 },
    });
    expect(getApplication(db, alice, app.id)?.companyName).toBe("Globex");
    expect(listCompanies(db, alice).map((c) => c.name)).toEqual(["Acme", "Globex"]);
  });

  it("validates input and company ownership", () => {
    expect(() => create({ role: "" })).toThrow();
    expect(() => create({ stage: "hired" as never })).toThrow();
    expect(() => create({ appliedDate: "2026-02-31" })).toThrow();
    expect(() => create({ jobUrl: "jobs" })).toThrow();
    const bobs = createCompany(db, bob, { name: "Bobco", tier: 1 }).id;
    expect(() => create({ companyId: bobs })).toThrow(ValidationError);
  });

  it("records stage history on moves and keeps board order", () => {
    const a = create({ stage: "applied", appliedDate: "2026-09-01" });
    const b = create({ stage: "applied", role: "B" });
    const c = create({ stage: "wishlist", role: "C" });

    moveApplication(db, alice, c.id, "applied", 0, today);
    const applied = listApplications(db, alice).filter((x) => x.stage === "applied");
    expect(applied.map((x) => x.role)).toEqual(["C", "Backend Engineer", "B"]);
    expect(getApplication(db, alice, c.id)?.appliedDate).toBe(today);
    expect(listStageEvents(db, alice, c.id).map((e) => e.toStage)).toEqual(["applied", "wishlist"]);

    // Reordering within a column records no event.
    moveApplication(db, alice, b.id, "applied", 0, today);
    expect(listStageEvents(db, alice, b.id)).toHaveLength(1);
    expect(
      listApplications(db, alice)
        .filter((x) => x.stage === "applied")
        .map((x) => x.role),
    ).toEqual(["B", "C", "Backend Engineer"]);

    moveApplication(db, alice, a.id, "technical_screen", 0, today, "email_suggestion");
    expect(listStageEvents(db, alice, a.id)[0]).toMatchObject({
      fromStage: "applied",
      toStage: "technical_screen",
      source: "email_suggestion",
    });
  });

  it("records a stage change made through the edit form", () => {
    const app = create();
    updateApplication(
      db,
      alice,
      app.id,
      input({ stage: "recruiter_screen", notes: "call on Monday" }),
      today,
    );
    expect(getApplication(db, alice, app.id)).toMatchObject({
      stage: "recruiter_screen",
      appliedDate: today,
      notes: "call on Monday",
    });
    expect(stages()).toEqual([
      ["wishlist", "recruiter_screen"],
      [null, "wishlist"],
    ]);
    updateApplication(
      db,
      alice,
      app.id,
      input({ stage: "recruiter_screen", role: "Staff" }),
      today,
    );
    expect(stages()).toHaveLength(2);
  });

  it("sets follow-ups, counts by company, and blocks deleting companies in use", () => {
    const app = create();
    setFollowUp(db, alice, app.id, "2026-09-30");
    expect(countDueFollowUps(db, alice, today)).toBe(0);
    expect(countDueFollowUps(db, alice, "2026-09-30")).toBe(1);
    expect(countDueFollowUps(db, bob, "2026-09-30")).toBe(0);
    expect(getApplication(db, alice, app.id)?.nextFollowUpDate).toBe("2026-09-30");
    setFollowUp(db, alice, app.id, null);
    expect(getApplication(db, alice, app.id)?.nextFollowUpDate).toBeNull();
    expect(countApplicationsByCompany(db, alice).get(acme)).toBe(1);
    expect(() => deleteCompany(db, alice, acme)).toThrow(ValidationError);
    deleteApplication(db, alice, app.id);
    expect(listStageEvents(db, alice, app.id)).toEqual([]);
    deleteCompany(db, alice, acme);
  });

  it("keeps users apart", () => {
    const app = create();
    expect(listApplications(db, bob)).toEqual([]);
    expect(getApplication(db, bob, app.id)).toBeNull();
    expect(listStageEvents(db, bob, app.id)).toEqual([]);
    expect(() => moveApplication(db, bob, app.id, "applied", 0, today)).toThrow(NotFoundError);
    expect(() => updateApplication(db, bob, app.id, input(), today)).toThrow(NotFoundError);
    expect(() => setFollowUp(db, bob, app.id, today)).toThrow(NotFoundError);
    expect(() => deleteApplication(db, bob, app.id)).toThrow(NotFoundError);
  });
});
