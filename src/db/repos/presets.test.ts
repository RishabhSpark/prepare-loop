import { beforeEach, describe, expect, it } from "vitest";
import { openTestDb, type Db } from "../client";
import { createUser } from "../test-helpers";
import { importSdConcepts } from "./presets";
import { listConcepts } from "./sd-concepts";

describe("preset imports", () => {
  let db: Db;
  let alice: string;

  beforeEach(async () => {
    db = await openTestDb();
    alice = await createUser(db);
  });

  it("imports system design concepts once", async () => {
    const first = await importSdConcepts(db, alice);
    expect(first.added).toBeGreaterThan(30);
    expect(await listConcepts(db, alice)).toHaveLength(first.added);
    expect((await importSdConcepts(db, alice)).added).toBe(0);
  });
});
