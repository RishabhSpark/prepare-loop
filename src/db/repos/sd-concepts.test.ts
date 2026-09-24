import { beforeEach, describe, expect, it } from "vitest";
import { openTestDb, type Db } from "../client";
import { createUser } from "../test-helpers";
import { NotFoundError, ValidationError } from "./errors";
import {
  createConcept,
  deleteConcept,
  listConceptCategories,
  listConceptReviews,
  listConcepts,
  reviewConcept,
  updateConcept,
} from "./sd-concepts";

describe("system design concepts repository", () => {
  let db: Db;
  let alice: string;
  let bob: string;

  beforeEach(async () => {
    db = await openTestDb();
    alice = await createUser(db);
    bob = await createUser(db);
  });

  it("creates concepts with validated links and categories", async () => {
    const c = await createConcept(db, alice, {
      name: " Consistent hashing ",
      category: "storage",
      confidence: 2,
      resourceLinks: ["https://example.com/a", "  ", "https://example.com/b"],
    });
    expect(c).toMatchObject({
      name: "Consistent hashing",
      category: "storage",
      confidence: 2,
      resourceLinks: ["https://example.com/a", "https://example.com/b"],
      lastReviewedDate: null,
    });
    await createConcept(db, alice, { name: "CDN", category: "networking", confidence: 3 });
    await createConcept(db, alice, { name: "Quorums", category: "storage", confidence: 1 });
    expect(await listConceptCategories(db, alice)).toEqual(["networking", "storage"]);
  });

  it("validates input", async () => {
    await expect(
      async () => await createConcept(db, alice, { name: "", confidence: 3 }),
    ).rejects.toThrow();
    await expect(
      async () => await createConcept(db, alice, { name: "x", confidence: 6 }),
    ).rejects.toThrow();
    await expect(
      async () => await createConcept(db, alice, { name: "x", confidence: 0 }),
    ).rejects.toThrow();
    await expect(
      async () =>
        await createConcept(db, alice, { name: "x", confidence: 3, resourceLinks: ["notaurl"] }),
    ).rejects.toThrow();
    await createConcept(db, alice, { name: "Caching", confidence: 3 });
    await expect(
      async () => await createConcept(db, alice, { name: "caching", confidence: 3 }),
    ).rejects.toThrow(ValidationError);
  });

  it("reviews a concept, logging history and updating confidence", async () => {
    const c = await createConcept(db, alice, { name: "Caching", confidence: 2 });
    await reviewConcept(db, alice, c.id, { date: "2026-09-20" });
    const after = await reviewConcept(db, alice, c.id, { date: "2026-09-24", confidence: 4 });
    expect(after).toMatchObject({ confidence: 4, lastReviewedDate: "2026-09-24" });
    // A back-dated review doesn't move the last-reviewed date backwards.
    expect((await reviewConcept(db, alice, c.id, { date: "2026-09-01" })).lastReviewedDate).toBe(
      "2026-09-24",
    );
    expect((await listConceptReviews(db, alice)).map((r) => [r.date, r.confidenceAfter])).toEqual([
      ["2026-09-24", 4],
      ["2026-09-20", 2],
      ["2026-09-01", 4],
    ]);
  });

  it("updates and deletes (cascading reviews)", async () => {
    const c = await createConcept(db, alice, { name: "Caching", confidence: 2 });
    await reviewConcept(db, alice, c.id, { date: "2026-09-20" });
    expect(
      await updateConcept(db, alice, c.id, {
        name: "Caching layers",
        category: "caching",
        confidence: 3,
      }),
    ).toMatchObject({
      name: "Caching layers",
      category: "caching",
      confidence: 3,
      lastReviewedDate: "2026-09-20",
    });
    await deleteConcept(db, alice, c.id);
    expect(await listConcepts(db, alice)).toEqual([]);
    expect(await listConceptReviews(db, alice)).toEqual([]);
  });

  it("keeps users apart", async () => {
    const c = await createConcept(db, alice, { name: "Caching", confidence: 2 });
    expect((await createConcept(db, bob, { name: "Caching", confidence: 5 })).confidence).toBe(5);
    expect(await listConcepts(db, bob)).toHaveLength(1);
    await expect(
      async () => await updateConcept(db, bob, c.id, { name: "x", confidence: 1 }),
    ).rejects.toThrow(NotFoundError);
    await expect(
      async () => await reviewConcept(db, bob, c.id, { date: "2026-09-24" }),
    ).rejects.toThrow(NotFoundError);
    await expect(async () => await deleteConcept(db, bob, c.id)).rejects.toThrow(NotFoundError);
    expect(await listConceptReviews(db, bob)).toEqual([]);
  });
});
