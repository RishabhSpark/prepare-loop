import { describe, expect, it } from "vitest";
import { openTestDb } from "../client";
import { createUser } from "../test-helpers";
import { NotFoundError } from "./errors";
import { createMock, deleteMock, listMocks, updateMock } from "./mocks";

const today = "2026-09-24";

describe("mock interviews repository", () => {
  it("logs, validates, updates, deletes and isolates mocks", async () => {
    const db = await openTestDb();
    const alice = await createUser(db);
    const bob = await createUser(db);
    await createMock(
      db,
      alice,
      { date: "2026-09-20", type: "dsa", partner: "Friend", rating: 3 },
      today,
    );
    const m = await createMock(
      db,
      alice,
      { date: today, type: "system_design", rating: 2, feedback: "Go deeper on storage" },
      today,
    );
    expect((await listMocks(db, alice)).map((x) => [x.date, x.type])).toEqual([
      [today, "system_design"],
      ["2026-09-20", "dsa"],
    ]);
    await expect(
      async () =>
        await createMock(db, alice, { date: "2026-09-25", type: "dsa", rating: 3 }, today),
    ).rejects.toThrow();
    await expect(
      async () => await createMock(db, alice, { date: today, type: "dsa", rating: 9 }, today),
    ).rejects.toThrow();
    expect(await listMocks(db, bob)).toEqual([]);
    await expect(
      async () => await updateMock(db, bob, m.id, { date: today, type: "dsa", rating: 1 }, today),
    ).rejects.toThrow(NotFoundError);
    expect(
      (await updateMock(db, alice, m.id, { date: today, type: "behavioral", rating: 4 }, today))
        .type,
    ).toBe("behavioral");
    await expect(async () => await deleteMock(db, bob, m.id)).rejects.toThrow(NotFoundError);
    await deleteMock(db, alice, m.id);
    expect(await listMocks(db, alice)).toHaveLength(1);
  });
});
