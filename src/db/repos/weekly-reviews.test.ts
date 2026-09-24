import { describe, expect, it } from "vitest";
import { openTestDb } from "../client";
import { createUser } from "../test-helpers";
import { getReflection, saveReflection } from "./weekly-reviews";

describe("weekly reviews repository", () => {
  it("stores one reflection per user per week, keyed by Monday", () => {
    const db = openTestDb();
    const alice = createUser(db);
    const bob = createUser(db);
    expect(getReflection(db, alice, "2026-09-24")).toBeNull();
    saveReflection(db, alice, "2026-09-24", { wentWell: "Kept the streak" });
    saveReflection(db, alice, "2026-09-21", { wentWell: "Kept the streak", toImprove: "More SD" });
    expect(getReflection(db, alice, "2026-09-27")).toEqual({
      wentWell: "Kept the streak",
      toImprove: "More SD",
      nextWeekFocus: "",
    });
    expect(getReflection(db, bob, "2026-09-21")).toBeNull();
    expect(getReflection(db, alice, "2026-09-28")).toBeNull();
  });
});
