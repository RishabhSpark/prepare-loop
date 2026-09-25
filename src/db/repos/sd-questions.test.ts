import { beforeEach, describe, expect, it } from "vitest";
import { openTestDb, type Db } from "../client";
import { createUser } from "../test-helpers";
import { NotFoundError, ValidationError } from "./errors";
import {
  createSdQuestion,
  deleteSdQuestion,
  listSdQuestions,
  updateSdQuestion,
} from "./sd-questions";

describe("custom system design questions", () => {
  let db: Db;
  let alice: string;
  let bob: string;
  beforeEach(async () => {
    db = await openTestDb();
    alice = await createUser(db);
    bob = await createUser(db);
  });

  it("adds, lists, updates and deletes your own questions", async () => {
    const q = await createSdQuestion(db, alice, {
      name: "Design a ride-sharing surge pricer",
      category: "Custom",
      difficulty: "hard",
    });
    await createSdQuestion(db, alice, { name: "Design a coupon system", difficulty: "medium" });
    expect((await listSdQuestions(db, alice)).map((x) => x.name)).toEqual([
      "Design a coupon system",
      "Design a ride-sharing surge pricer",
    ]);
    await updateSdQuestion(db, alice, q.id, {
      name: "Design surge pricing",
      category: "Custom",
      difficulty: "hard",
    });
    expect((await listSdQuestions(db, alice)).map((x) => x.name)).toContain("Design surge pricing");
    await deleteSdQuestion(db, alice, q.id);
    expect(await listSdQuestions(db, alice)).toHaveLength(1);
  });

  it("rejects duplicates, built-in names and bad input", async () => {
    await createSdQuestion(db, alice, { name: "Design X", difficulty: "easy" });
    await expect(
      createSdQuestion(db, alice, { name: "design x", difficulty: "easy" }),
    ).rejects.toThrow(ValidationError);
    await expect(
      createSdQuestion(db, alice, { name: "Design a URL shortener", difficulty: "easy" }),
    ).rejects.toThrow(/built-in/);
    await expect(createSdQuestion(db, alice, { name: " ", difficulty: "easy" })).rejects.toThrow();
    await createSdQuestion(db, bob, { name: "Design X", difficulty: "easy" }); // per user
  });

  it("keeps users apart", async () => {
    const q = await createSdQuestion(db, alice, { name: "Mine", difficulty: "easy" });
    expect(await listSdQuestions(db, bob)).toEqual([]);
    await expect(
      updateSdQuestion(db, bob, q.id, { name: "Stolen", difficulty: "easy" }),
    ).rejects.toThrow(NotFoundError);
    await expect(deleteSdQuestion(db, bob, q.id)).rejects.toThrow(NotFoundError);
  });
});
