import { beforeEach, describe, expect, it } from "vitest";
import { openTestDb, type Db } from "../client";
import { createUser } from "../test-helpers";
import { createApplication } from "./applications";
import { createCompany } from "./companies";
import { NotFoundError, ValidationError } from "./errors";
import { createInterview } from "./interviews";
import {
  createStory,
  deleteStory,
  listStories,
  listTags,
  setInterviewStories,
  storyIdsByInterview,
  updateStory,
} from "./stories";

describe("stories repository", () => {
  let db: Db;
  let alice: string;
  let bob: string;

  beforeEach(async () => {
    db = await openTestDb();
    alice = await createUser(db);
    bob = await createUser(db);
  });

  it("creates STAR stories with normalised, shared tags", async () => {
    await createStory(db, alice, {
      title: "Led the migration",
      situation: "Legacy DB",
      action: "Planned a dual-write",
      tags: ["Leadership", " ownership ", "leadership", ""],
    });
    await createStory(db, alice, { title: "Missed a deadline", tags: ["failure", "Ownership"] });
    expect((await listStories(db, alice)).map((s) => [s.title, s.tags])).toEqual([
      ["Led the migration", ["leadership", "ownership"]],
      ["Missed a deadline", ["failure", "ownership"]],
    ]);
    expect(await listTags(db, alice)).toEqual([
      { name: "failure", count: 1 },
      { name: "leadership", count: 1 },
      { name: "ownership", count: 2 },
    ]);
  });

  it("filters by tag and searches all STAR fields", async () => {
    await createStory(db, alice, { title: "A", result: "Cut latency by 40%", tags: ["impact"] });
    await createStory(db, alice, { title: "B", tags: ["conflict"] });
    expect((await listStories(db, alice, { tag: "Impact" })).map((s) => s.title)).toEqual(["A"]);
    expect((await listStories(db, alice, { search: "latency" })).map((s) => s.title)).toEqual([
      "A",
    ]);
  });

  it("updates tags and cleans up unused ones", async () => {
    const s = await createStory(db, alice, { title: "A", tags: ["old"] });
    await updateStory(db, alice, s.id, { title: "A2", tags: ["new"] });
    expect((await listTags(db, alice)).map((t) => t.name)).toEqual(["new"]);
    await deleteStory(db, alice, s.id);
    expect(await listTags(db, alice)).toEqual([]);
  });

  it("validates and keeps users apart", async () => {
    await expect(async () => await createStory(db, alice, { title: "" })).rejects.toThrow();
    const s = await createStory(db, alice, { title: "Mine", tags: ["x"] });
    await createStory(db, bob, { title: "Theirs", tags: ["x"] });
    expect((await listStories(db, bob)).map((x) => x.title)).toEqual(["Theirs"]);
    await expect(async () => await updateStory(db, bob, s.id, { title: "x" })).rejects.toThrow(
      NotFoundError,
    );
    await expect(async () => await deleteStory(db, bob, s.id)).rejects.toThrow(NotFoundError);
  });

  it("links stories to interviews", async () => {
    const company = (await createCompany(db, alice, { name: "Acme", tier: 1 })).id;
    const app = (
      await createApplication(
        db,
        alice,
        { companyId: company, role: "SWE", source: "referral", stage: "onsite" },
        "2026-09-24",
      )
    ).id;
    const iv = await createInterview(db, alice, {
      applicationId: app,
      roundType: "behavioral",
      scheduledDate: "2026-09-26",
    });
    const s1 = await createStory(db, alice, { title: "A" });
    const s2 = await createStory(db, alice, { title: "B" });
    await setInterviewStories(db, alice, iv.id, [s1.id, s2.id, s1.id]);
    expect((await storyIdsByInterview(db, alice)).get(iv.id)?.sort()).toEqual(
      [s1.id, s2.id].sort(),
    );
    await setInterviewStories(db, alice, iv.id, [s2.id]);
    expect((await storyIdsByInterview(db, alice)).get(iv.id)).toEqual([s2.id]);
    const bobs = await createStory(db, bob, { title: "Bob's" });
    await expect(
      async () => await setInterviewStories(db, alice, iv.id, [bobs.id]),
    ).rejects.toThrow(ValidationError);
    await expect(async () => await setInterviewStories(db, bob, iv.id, [])).rejects.toThrow(
      NotFoundError,
    );
    expect((await storyIdsByInterview(db, bob)).size).toBe(0);
  });
});
