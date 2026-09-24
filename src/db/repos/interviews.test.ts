import { beforeEach, describe, expect, it } from "vitest";
import { openTestDb, type Db } from "../client";
import { createUser } from "../test-helpers";
import { createApplication, deleteApplication } from "./applications";
import { createCompany } from "./companies";
import { NotFoundError, ValidationError } from "./errors";
import {
  addChecklistItem,
  createInterview,
  deleteChecklistItem,
  deleteInterview,
  getInterview,
  listInterviews,
  setChecklistItemDone,
  updateInterview,
  type InterviewInput,
} from "./interviews";
import { createPattern } from "./patterns";

describe("interviews repository", () => {
  let db: Db;
  let alice: string;
  let bob: string;
  let appId: string;
  let graphs: string;

  beforeEach(() => {
    db = openTestDb();
    alice = createUser(db);
    bob = createUser(db);
    const acme = createCompany(db, alice, { name: "Acme", tier: 1 }).id;
    appId = createApplication(
      db,
      alice,
      { companyId: acme, role: "SWE", source: "referral", stage: "technical_screen" },
      "2026-09-24",
    ).id;
    graphs = createPattern(db, alice, "Graphs").id;
  });

  const input = (extra: Partial<InterviewInput> = {}): InterviewInput => ({
    applicationId: appId,
    roundType: "dsa",
    scheduledDate: "2026-09-26",
    ...extra,
  });

  it("creates interviews with focus patterns, listed by date and time", () => {
    createInterview(db, alice, input({ scheduledDate: "2026-09-30", roundType: "system_design" }));
    createInterview(db, alice, input({ scheduledTime: "14:00", patternIds: [graphs] }));
    createInterview(db, alice, input({ scheduledTime: "09:30", durationMinutes: 45 }));
    expect(
      listInterviews(db, alice).map((i) => [
        i.scheduledDate,
        i.scheduledTime,
        i.companyName,
        i.patterns.length,
      ]),
    ).toEqual([
      ["2026-09-26", "09:30", "Acme", 0],
      ["2026-09-26", "14:00", "Acme", 1],
      ["2026-09-30", null, "Acme", 0],
    ]);
    expect(listInterviews(db, alice, { applicationId: appId })).toHaveLength(3);
  });

  it("validates input and ownership", () => {
    expect(() => createInterview(db, alice, input({ scheduledDate: "tomorrow" }))).toThrow();
    expect(() => createInterview(db, alice, input({ scheduledTime: "25:00" }))).toThrow();
    expect(() => createInterview(db, alice, input({ roundType: "vibes" as never }))).toThrow();
    const bobsPattern = createPattern(db, bob, "DP").id;
    expect(() => createInterview(db, alice, input({ patternIds: [bobsPattern] }))).toThrow(
      ValidationError,
    );
    expect(() => createInterview(db, bob, input())).toThrow(ValidationError);
    expect(listInterviews(db, alice)).toEqual([]);
  });

  it("updates outcome, feedback and patterns", () => {
    const i = createInterview(db, alice, input({ patternIds: [graphs] }));
    updateInterview(
      db,
      alice,
      i.id,
      input({ outcome: "passed", feedbackNotes: "went well", patternIds: [] }),
    );
    expect(getInterview(db, alice, i.id)).toMatchObject({
      outcome: "passed",
      feedbackNotes: "went well",
      patterns: [],
    });
  });

  it("manages the prep checklist", () => {
    const i = createInterview(db, alice, input());
    const a = addChecklistItem(db, alice, i.id, " Review graph problems ");
    addChecklistItem(db, alice, i.id, "Prepare questions to ask");
    expect(() => addChecklistItem(db, alice, i.id, "  ")).toThrow();
    setChecklistItemDone(db, alice, a.id, true);
    expect(getInterview(db, alice, i.id)?.checklist.map((c) => [c.text, c.done])).toEqual([
      ["Review graph problems", true],
      ["Prepare questions to ask", false],
    ]);
    deleteChecklistItem(db, alice, a.id);
    expect(getInterview(db, alice, i.id)?.checklist).toHaveLength(1);
  });

  it("keeps users apart and cascades with the application", () => {
    const i = createInterview(db, alice, input());
    const item = addChecklistItem(db, alice, i.id, "x");
    expect(listInterviews(db, bob)).toEqual([]);
    expect(getInterview(db, bob, i.id)).toBeNull();
    expect(() => updateInterview(db, bob, i.id, input())).toThrow(NotFoundError);
    expect(() => addChecklistItem(db, bob, i.id, "x")).toThrow(NotFoundError);
    expect(() => setChecklistItemDone(db, bob, item.id, true)).toThrow(NotFoundError);
    expect(() => deleteChecklistItem(db, bob, item.id)).toThrow(NotFoundError);
    expect(() => deleteInterview(db, bob, i.id)).toThrow(NotFoundError);
    deleteApplication(db, alice, appId);
    expect(listInterviews(db, alice)).toEqual([]);
  });
});
