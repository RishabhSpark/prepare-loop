import { beforeEach, describe, expect, it } from "vitest";
import { openTestDb, type Db } from "../client";
import { createUser } from "../test-helpers";
import { listPatterns } from "./patterns";
import { createProblem, listProblems } from "./problems";
import { importDsaList, importSdConcepts } from "./presets";
import { listConcepts } from "./sd-concepts";

describe("preset imports", () => {
  let db: Db;
  let alice: string;
  let bob: string;

  beforeEach(async () => {
    db = await openTestDb();
    alice = await createUser(db);
    bob = await createUser(db);
  });

  it("imports NeetCode 150 with patterns, and is idempotent", async () => {
    expect(await importDsaList(db, alice, "neetcode150")).toEqual({ added: 150, skipped: 0 });
    expect(await listProblems(db, alice, {})).toHaveLength(150);
    expect(await listPatterns(db, alice)).toHaveLength(18);
    expect(await importDsaList(db, alice, "neetcode150")).toEqual({ added: 0, skipped: 150 });
    expect(await listProblems(db, bob, {})).toHaveLength(0);
  });

  it("Blind 75 after NeetCode 150 adds nothing new", async () => {
    await importDsaList(db, alice, "neetcode150");
    expect((await importDsaList(db, alice, "blind75")).added).toBe(0);
  });

  it("filters back down to one list after importing both", async () => {
    await importDsaList(db, alice, "blind75");
    await importDsaList(db, alice, "neetcode150");
    await createProblem(db, alice, { title: "My own problem", url: "", difficulty: "easy" });
    expect(await listProblems(db, alice, {})).toHaveLength(151);
    expect(await listProblems(db, alice, { listId: "blind75" })).toHaveLength(75);
    expect(await listProblems(db, alice, { listId: "neetcode150" })).toHaveLength(150);
  });

  it("matches a list by title when the link differs", async () => {
    await createProblem(db, alice, { title: " two sum ", url: "", difficulty: "easy" });
    await createProblem(db, alice, { title: "Other", url: "", difficulty: "easy" });
    const titles = (await listProblems(db, alice, { listId: "blind75" })).map((p) => p.title);
    expect(titles).toEqual(["two sum"]);
  });

  it("skips problems the user already added by title", async () => {
    await createProblem(db, alice, { title: "two sum", url: "", difficulty: "easy" });
    const res = await importDsaList(db, alice, "blind75");
    expect(res).toEqual({ added: 74, skipped: 1 });
  });

  it("imports system design concepts once", async () => {
    const first = await importSdConcepts(db, alice);
    expect(first.added).toBeGreaterThan(30);
    expect(await listConcepts(db, alice)).toHaveLength(first.added);
    expect((await importSdConcepts(db, alice)).added).toBe(0);
  });
});
