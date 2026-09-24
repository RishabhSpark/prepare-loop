import { beforeEach, describe, expect, it } from "vitest";
import { BackupError, exportUserData, restoreUserData, type Backup } from "./backup";
import { openTestDb, type Db } from "./client";
import { createApplication, moveApplication } from "./repos/applications";
import { logAttempt, unmasterProblem } from "./repos/attempts";
import { createCompany } from "./repos/companies";
import { createContact } from "./repos/contacts";
import { addChecklistItem, createInterview } from "./repos/interviews";
import { createMock } from "./repos/mocks";
import { createOffer } from "./repos/offers";
import { createPattern } from "./repos/patterns";
import { getOrCreatePlan, setPlanItemStatus } from "./repos/plans";
import { createProblem } from "./repos/problems";
import { completeOnboarding, getSettings } from "./repos/settings";
import { createConcept, reviewConcept } from "./repos/sd-concepts";
import { createPractice } from "./repos/sd-practices";
import { createStory, setInterviewStories } from "./repos/stories";
import { saveReflection } from "./repos/weekly-reviews";
import { createUser } from "./test-helpers";

const today = "2026-09-24";

/** Fills one user's account with at least one row in every table. */
function seed(db: Db, userId: string) {
  completeOnboarding(db, userId, {
    timeZone: "UTC",
    targetDate: "2026-10-10",
    minutesByWeekday: [0, 60, 60, 60, 60, 60, 120],
    dailyNewProblemGoal: 2,
  });
  const settings = getSettings(db, userId)!;
  const ctx = { today, config: settings };
  const tp = createPattern(db, userId, "Two Pointers");
  const dp = createPattern(db, userId, "DP");
  const a = createProblem(db, userId, {
    title: "Two Sum",
    url: "https://example.com/1",
    difficulty: "easy",
    patternIds: [tp.id],
  });
  createProblem(db, userId, {
    title: "Coin Change",
    url: "",
    difficulty: "medium",
    patternIds: [dp.id, tp.id],
  });
  // Clean solves with a final 14-day gap: mastered on the last one.
  for (const d of ["2026-09-01", "2026-09-04", "2026-09-10", "2026-09-24"]) {
    logAttempt(db, userId, a.id, { date: d, result: "clean", minutes: 10 }, ctx);
  }
  const c = createConcept(db, userId, {
    name: "Caching",
    category: "storage",
    confidence: 2,
    resourceLinks: ["https://example.com/c"],
  });
  reviewConcept(db, userId, c.id, { date: today, confidence: 3 });
  createPractice(
    db,
    userId,
    { problemName: "URL shortener", date: today, selfRating: 3, missed: "analytics" },
    today,
  );
  const acme = createCompany(db, userId, {
    name: "Acme",
    tier: 1,
    website: "https://acme.example",
  });
  const app = createApplication(
    db,
    userId,
    { companyId: acme.id, role: "SWE", source: "referral", stage: "wishlist" },
    today,
  );
  moveApplication(db, userId, app.id, "applied", 0, today);
  createContact(db, userId, { name: "Priya", companyId: acme.id, email: "p@acme.example" });
  createContact(db, userId, { name: "No company" });
  const iv = createInterview(db, userId, {
    applicationId: app.id,
    roundType: "dsa",
    scheduledDate: "2026-09-26",
    patternIds: [tp.id],
  });
  addChecklistItem(db, userId, iv.id, "Redo graphs");
  const story = createStory(db, userId, {
    title: "Led migration",
    action: "dual writes",
    tags: ["leadership"],
  });
  setInterviewStories(db, userId, iv.id, [story.id]);
  createMock(db, userId, { date: today, type: "behavioral", rating: 4 }, today);
  createOffer(db, userId, {
    applicationId: app.id,
    currency: "USD",
    base: 100000,
    equityTotal: 40000,
    equityVestingYears: 4,
  });
  const plan = getOrCreatePlan(db, userId, settings, today);
  if (plan.items[0]) setPlanItemStatus(db, userId, plan.items[0].id, "done", 20);
  saveReflection(db, userId, today, { wentWell: "Consistent" });
  return { problemId: a.id };
}

/** Replaces ids with stable placeholders so two backups can be compared. */
function normalize(backup: Backup) {
  const names = new Map<string, string>();
  const name = (id: string) => {
    if (!names.has(id)) names.set(id, `#${names.size}`);
    return names.get(id)!;
  };
  const data: Record<string, unknown[]> = {};
  for (const [table, rows] of Object.entries(backup.data)) {
    data[table] = (rows ?? []).map((row) =>
      Object.fromEntries(
        Object.entries(row).map(([k, v]) => [
          k,
          (k === "id" || k.endsWith("Id")) && typeof v === "string" ? name(v) : v,
        ]),
      ),
    );
  }
  // Row order within link tables follows their index, so compare as sets.
  for (const rows of Object.values(data))
    rows.sort((x, y) => JSON.stringify(x).localeCompare(JSON.stringify(y)));
  return data;
}

describe("backup", () => {
  let db: Db;
  let alice: string;
  let bob: string;

  beforeEach(() => {
    db = openTestDb();
    alice = createUser(db);
    bob = createUser(db);
  });

  it("exports every table with rows and no user ids or auth data", () => {
    seed(db, alice);
    const backup = exportUserData(db, alice, new Date("2026-09-24T10:00:00Z"));
    expect(backup).toMatchObject({
      app: "offer-loop",
      version: 1,
      exportedAt: "2026-09-24T10:00:00.000Z",
    });
    for (const [table, rows] of Object.entries(backup.data)) {
      expect(rows?.length, table).toBeGreaterThan(0);
    }
    const json = JSON.stringify(backup);
    expect(json).not.toContain(alice);
    expect(json).not.toMatch(/session|access_token/);
  });

  it("round-trips: export → wipe → import reproduces identical data", () => {
    seed(db, alice);
    const before = exportUserData(db, alice);
    const counts = restoreUserData(db, alice, JSON.parse(JSON.stringify(before)));
    expect(counts.problems).toBe(2);
    const after = exportUserData(db, alice);
    expect(normalize(after)).toEqual(normalize(before));
    // Fresh ids were assigned.
    expect(after.data.problems?.[0]?.id).not.toBe(before.data.problems?.[0]?.id);
  });

  it("restores into another account without touching the original", () => {
    seed(db, alice);
    const backup = JSON.parse(JSON.stringify(exportUserData(db, alice)));
    restoreUserData(db, bob, backup);
    expect(normalize(exportUserData(db, bob))).toEqual(normalize(exportUserData(db, alice)));
    restoreUserData(db, bob, { app: "offer-loop", version: 1, exportedAt: "", data: {} });
    expect(exportUserData(db, bob).data.problems).toEqual([]);
    expect(exportUserData(db, alice).data.problems).toHaveLength(2);
  });

  it("keeps un-mastering history through a restore", () => {
    const { problemId } = seed(db, alice);
    unmasterProblem(db, alice, problemId, today);
    const before = exportUserData(db, alice);
    restoreUserData(db, alice, JSON.parse(JSON.stringify(before)));
    expect(
      exportUserData(db, alice).data.problems?.find((p) => p.title === "Two Sum"),
    ).toMatchObject({
      status: "revising",
      unmasteredOn: today,
    });
  });

  it("rejects invalid backups and changes nothing", () => {
    seed(db, alice);
    const good = JSON.parse(JSON.stringify(exportUserData(db, alice))) as Backup;
    const expectRejected = (raw: unknown, message: RegExp) => {
      expect(() => restoreUserData(db, alice, raw)).toThrow(message);
      expect(exportUserData(db, alice).data.problems).toHaveLength(2);
    };
    expectRejected({ app: "other", version: 1, data: {} }, /isn't an Offer Loop backup/);
    expectRejected({ ...good, version: 99 }, /Unsupported backup version/);
    expectRejected({ ...good, data: { ...good.data, hackers: [] } }, /Unknown section/);
    expectRejected(
      {
        ...good,
        data: { ...good.data, problems: [{ ...good.data.problems![0], difficulty: "insane" }] },
      },
      /problems row 1/,
    );
    expectRejected(
      {
        ...good,
        data: { ...good.data, attempts: [{ ...good.data.attempts![0], problemId: "missing" }] },
      },
      /missing problemId/,
    );
    expect(() => restoreUserData(db, alice, "not json")).toThrow(BackupError);
  });
});
