import { describe, expect, it } from "vitest";
import { openTestDb } from "../client";
import { createUser } from "../test-helpers";
import { NotFoundError } from "./errors";
import { createMock, deleteMock, listMocks, updateMock } from "./mocks";

const today = "2026-09-24";

describe("mock interviews repository", () => {
  it("logs, validates, updates, deletes and isolates mocks", () => {
    const db = openTestDb();
    const alice = createUser(db);
    const bob = createUser(db);
    createMock(db, alice, { date: "2026-09-20", type: "dsa", partner: "Friend", rating: 3 }, today);
    const m = createMock(
      db,
      alice,
      { date: today, type: "system_design", rating: 2, feedback: "Go deeper on storage" },
      today,
    );
    expect(listMocks(db, alice).map((x) => [x.date, x.type])).toEqual([
      [today, "system_design"],
      ["2026-09-20", "dsa"],
    ]);
    expect(() =>
      createMock(db, alice, { date: "2026-09-25", type: "dsa", rating: 3 }, today),
    ).toThrow();
    expect(() => createMock(db, alice, { date: today, type: "dsa", rating: 9 }, today)).toThrow();
    expect(listMocks(db, bob)).toEqual([]);
    expect(() => updateMock(db, bob, m.id, { date: today, type: "dsa", rating: 1 }, today)).toThrow(
      NotFoundError,
    );
    expect(
      updateMock(db, alice, m.id, { date: today, type: "behavioral", rating: 4 }, today).type,
    ).toBe("behavioral");
    expect(() => deleteMock(db, bob, m.id)).toThrow(NotFoundError);
    deleteMock(db, alice, m.id);
    expect(listMocks(db, alice)).toHaveLength(1);
  });
});
