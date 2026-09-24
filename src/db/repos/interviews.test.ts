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

  beforeEach(async () => {
    db = await openTestDb();
    alice = await createUser(db);
    bob = await createUser(db);
    const acme = (await createCompany(db, alice, { name: "Acme", tier: 1 })).id;
    appId = (
      await createApplication(
        db,
        alice,
        { companyId: acme, role: "SWE", source: "referral", stage: "technical_screen" },
        "2026-09-24",
      )
    ).id;
    graphs = (await createPattern(db, alice, "Graphs")).id;
  });

  const input = (extra: Partial<InterviewInput> = {}): InterviewInput => ({
    applicationId: appId,
    roundType: "dsa",
    scheduledDate: "2026-09-26",
    ...extra,
  });

  it("creates interviews with focus patterns, listed by date and time", async () => {
    await createInterview(
      db,
      alice,
      input({ scheduledDate: "2026-09-30", roundType: "system_design" }),
    );
    await createInterview(db, alice, input({ scheduledTime: "14:00", patternIds: [graphs] }));
    await createInterview(db, alice, input({ scheduledTime: "09:30", durationMinutes: 45 }));
    expect(
      (await listInterviews(db, alice)).map((i) => [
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
    expect(await listInterviews(db, alice, { applicationId: appId })).toHaveLength(3);
  });

  it("validates input and ownership", async () => {
    await expect(
      async () => await createInterview(db, alice, input({ scheduledDate: "tomorrow" })),
    ).rejects.toThrow();
    await expect(
      async () => await createInterview(db, alice, input({ scheduledTime: "25:00" })),
    ).rejects.toThrow();
    await expect(
      async () => await createInterview(db, alice, input({ roundType: "vibes" as never })),
    ).rejects.toThrow();
    const bobsPattern = (await createPattern(db, bob, "DP")).id;
    await expect(
      async () => await createInterview(db, alice, input({ patternIds: [bobsPattern] })),
    ).rejects.toThrow(ValidationError);
    await expect(async () => await createInterview(db, bob, input())).rejects.toThrow(
      ValidationError,
    );
    expect(await listInterviews(db, alice)).toEqual([]);
  });

  it("updates outcome, feedback and patterns", async () => {
    const i = await createInterview(db, alice, input({ patternIds: [graphs] }));
    await updateInterview(
      db,
      alice,
      i.id,
      input({ outcome: "passed", feedbackNotes: "went well", patternIds: [] }),
    );
    expect(await getInterview(db, alice, i.id)).toMatchObject({
      outcome: "passed",
      feedbackNotes: "went well",
      patterns: [],
    });
  });

  it("manages the prep checklist", async () => {
    const i = await createInterview(db, alice, input());
    const a = await addChecklistItem(db, alice, i.id, " Review graph problems ");
    await addChecklistItem(db, alice, i.id, "Prepare questions to ask");
    await expect(async () => await addChecklistItem(db, alice, i.id, "  ")).rejects.toThrow();
    await setChecklistItemDone(db, alice, a.id, true);
    expect((await getInterview(db, alice, i.id))?.checklist.map((c) => [c.text, c.done])).toEqual([
      ["Review graph problems", true],
      ["Prepare questions to ask", false],
    ]);
    await deleteChecklistItem(db, alice, a.id);
    expect((await getInterview(db, alice, i.id))?.checklist).toHaveLength(1);
  });

  it("keeps users apart and cascades with the application", async () => {
    const i = await createInterview(db, alice, input());
    const item = await addChecklistItem(db, alice, i.id, "x");
    expect(await listInterviews(db, bob)).toEqual([]);
    expect(await getInterview(db, bob, i.id)).toBeNull();
    await expect(async () => await updateInterview(db, bob, i.id, input())).rejects.toThrow(
      NotFoundError,
    );
    await expect(async () => await addChecklistItem(db, bob, i.id, "x")).rejects.toThrow(
      NotFoundError,
    );
    await expect(async () => await setChecklistItemDone(db, bob, item.id, true)).rejects.toThrow(
      NotFoundError,
    );
    await expect(async () => await deleteChecklistItem(db, bob, item.id)).rejects.toThrow(
      NotFoundError,
    );
    await expect(async () => await deleteInterview(db, bob, i.id)).rejects.toThrow(NotFoundError);
    await deleteApplication(db, alice, appId);
    expect(await listInterviews(db, alice)).toEqual([]);
  });
});
