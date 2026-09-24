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

  beforeEach(() => {
    db = openTestDb();
    alice = createUser(db);
    bob = createUser(db);
  });

  it("creates concepts with validated links and categories", () => {
    const c = createConcept(db, alice, {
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
    createConcept(db, alice, { name: "CDN", category: "networking", confidence: 3 });
    createConcept(db, alice, { name: "Quorums", category: "storage", confidence: 1 });
    expect(listConceptCategories(db, alice)).toEqual(["networking", "storage"]);
  });

  it("validates input", () => {
    expect(() => createConcept(db, alice, { name: "", confidence: 3 })).toThrow();
    expect(() => createConcept(db, alice, { name: "x", confidence: 6 })).toThrow();
    expect(() => createConcept(db, alice, { name: "x", confidence: 0 })).toThrow();
    expect(() =>
      createConcept(db, alice, { name: "x", confidence: 3, resourceLinks: ["notaurl"] }),
    ).toThrow();
    createConcept(db, alice, { name: "Caching", confidence: 3 });
    expect(() => createConcept(db, alice, { name: "caching", confidence: 3 })).toThrow(
      ValidationError,
    );
  });

  it("reviews a concept, logging history and updating confidence", () => {
    const c = createConcept(db, alice, { name: "Caching", confidence: 2 });
    reviewConcept(db, alice, c.id, { date: "2026-09-20" });
    const after = reviewConcept(db, alice, c.id, { date: "2026-09-24", confidence: 4 });
    expect(after).toMatchObject({ confidence: 4, lastReviewedDate: "2026-09-24" });
    // A back-dated review doesn't move the last-reviewed date backwards.
    expect(reviewConcept(db, alice, c.id, { date: "2026-09-01" }).lastReviewedDate).toBe(
      "2026-09-24",
    );
    expect(listConceptReviews(db, alice).map((r) => [r.date, r.confidenceAfter])).toEqual([
      ["2026-09-24", 4],
      ["2026-09-20", 2],
      ["2026-09-01", 4],
    ]);
  });

  it("updates and deletes (cascading reviews)", () => {
    const c = createConcept(db, alice, { name: "Caching", confidence: 2 });
    reviewConcept(db, alice, c.id, { date: "2026-09-20" });
    expect(
      updateConcept(db, alice, c.id, {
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
    deleteConcept(db, alice, c.id);
    expect(listConcepts(db, alice)).toEqual([]);
    expect(listConceptReviews(db, alice)).toEqual([]);
  });

  it("keeps users apart", () => {
    const c = createConcept(db, alice, { name: "Caching", confidence: 2 });
    expect(createConcept(db, bob, { name: "Caching", confidence: 5 }).confidence).toBe(5);
    expect(listConcepts(db, bob)).toHaveLength(1);
    expect(() => updateConcept(db, bob, c.id, { name: "x", confidence: 1 })).toThrow(NotFoundError);
    expect(() => reviewConcept(db, bob, c.id, { date: "2026-09-24" })).toThrow(NotFoundError);
    expect(() => deleteConcept(db, bob, c.id)).toThrow(NotFoundError);
    expect(listConceptReviews(db, bob)).toEqual([]);
  });
});
