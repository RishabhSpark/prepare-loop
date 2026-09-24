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

  beforeEach(() => {
    db = openTestDb();
    alice = createUser(db);
    bob = createUser(db);
  });

  it("creates STAR stories with normalised, shared tags", () => {
    createStory(db, alice, {
      title: "Led the migration",
      situation: "Legacy DB",
      action: "Planned a dual-write",
      tags: ["Leadership", " ownership ", "leadership", ""],
    });
    createStory(db, alice, { title: "Missed a deadline", tags: ["failure", "Ownership"] });
    expect(listStories(db, alice).map((s) => [s.title, s.tags])).toEqual([
      ["Led the migration", ["leadership", "ownership"]],
      ["Missed a deadline", ["failure", "ownership"]],
    ]);
    expect(listTags(db, alice)).toEqual([
      { name: "failure", count: 1 },
      { name: "leadership", count: 1 },
      { name: "ownership", count: 2 },
    ]);
  });

  it("filters by tag and searches all STAR fields", () => {
    createStory(db, alice, { title: "A", result: "Cut latency by 40%", tags: ["impact"] });
    createStory(db, alice, { title: "B", tags: ["conflict"] });
    expect(listStories(db, alice, { tag: "Impact" }).map((s) => s.title)).toEqual(["A"]);
    expect(listStories(db, alice, { search: "latency" }).map((s) => s.title)).toEqual(["A"]);
  });

  it("updates tags and cleans up unused ones", () => {
    const s = createStory(db, alice, { title: "A", tags: ["old"] });
    updateStory(db, alice, s.id, { title: "A2", tags: ["new"] });
    expect(listTags(db, alice).map((t) => t.name)).toEqual(["new"]);
    deleteStory(db, alice, s.id);
    expect(listTags(db, alice)).toEqual([]);
  });

  it("validates and keeps users apart", () => {
    expect(() => createStory(db, alice, { title: "" })).toThrow();
    const s = createStory(db, alice, { title: "Mine", tags: ["x"] });
    createStory(db, bob, { title: "Theirs", tags: ["x"] });
    expect(listStories(db, bob).map((x) => x.title)).toEqual(["Theirs"]);
    expect(() => updateStory(db, bob, s.id, { title: "x" })).toThrow(NotFoundError);
    expect(() => deleteStory(db, bob, s.id)).toThrow(NotFoundError);
  });

  it("links stories to interviews", () => {
    const company = createCompany(db, alice, { name: "Acme", tier: 1 }).id;
    const app = createApplication(
      db,
      alice,
      { companyId: company, role: "SWE", source: "referral", stage: "onsite" },
      "2026-09-24",
    ).id;
    const iv = createInterview(db, alice, {
      applicationId: app,
      roundType: "behavioral",
      scheduledDate: "2026-09-26",
    });
    const s1 = createStory(db, alice, { title: "A" });
    const s2 = createStory(db, alice, { title: "B" });
    setInterviewStories(db, alice, iv.id, [s1.id, s2.id, s1.id]);
    expect(storyIdsByInterview(db, alice).get(iv.id)?.sort()).toEqual([s1.id, s2.id].sort());
    setInterviewStories(db, alice, iv.id, [s2.id]);
    expect(storyIdsByInterview(db, alice).get(iv.id)).toEqual([s2.id]);
    const bobs = createStory(db, bob, { title: "Bob's" });
    expect(() => setInterviewStories(db, alice, iv.id, [bobs.id])).toThrow(ValidationError);
    expect(() => setInterviewStories(db, bob, iv.id, [])).toThrow(NotFoundError);
    expect(storyIdsByInterview(db, bob).size).toBe(0);
  });
});
