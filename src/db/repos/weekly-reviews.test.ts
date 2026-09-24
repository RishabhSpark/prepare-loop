import { describe, expect, it } from "vitest";
import { openTestDb } from "../client";
import { createUser } from "../test-helpers";
import { getReflection, saveReflection } from "./weekly-reviews";

describe("weekly reviews repository", () => {
  it("stores one reflection per user per week, keyed by Monday", async () => {
    const db = await openTestDb();
    const alice = await createUser(db);
    const bob = await createUser(db);
    expect(await getReflection(db, alice, "2026-09-24")).toBeNull();
    await saveReflection(db, alice, "2026-09-24", { wentWell: "Kept the streak" });
    await saveReflection(db, alice, "2026-09-21", {
      wentWell: "Kept the streak",
      toImprove: "More SD",
    });
    expect(await getReflection(db, alice, "2026-09-27")).toEqual({
      wentWell: "Kept the streak",
      toImprove: "More SD",
      nextWeekFocus: "",
    });
    expect(await getReflection(db, bob, "2026-09-21")).toBeNull();
    expect(await getReflection(db, alice, "2026-09-28")).toBeNull();
  });
});
