import { beforeEach, describe, expect, it } from "vitest";
import { OPERATIONS } from "@/api/contract";
import { exportUserData } from "@/db/backup";
import { openTestDb, type Db } from "@/db/client";
import { createApiToken, listApiTokens } from "@/db/repos/api-tokens";
import { createUser } from "@/db/test-helpers";
import { seedUserData, type SeededIds } from "@/db/test-seed";
import { ISOLATION_FIXTURES } from "./isolation.fixtures";
import { call } from "./test-helpers";

/**
 * Everything that identifies the owner's private data: every row id and token id. Public
 * lists (and their questions) are shared with everyone by design, so they're left out.
 */
async function ownerFootprint(db: Db, userId: string) {
  const backup = await exportUserData(db, userId, new Date(0));
  const publicLists = new Set(
    (backup.data.problemLists ?? [])
      .filter((l) => l.visibility === "public")
      .map((l) => l.id as string),
  );
  const ids = new Set<string>([userId]);
  for (const [table, rows] of Object.entries(backup.data)) {
    for (const row of rows ?? []) {
      if (typeof row.id !== "string") continue;
      if (table === "problemLists" && publicLists.has(row.id)) continue;
      if (table === "problemListItems" && publicLists.has(row.listId as string)) continue;
      ids.add(row.id);
    }
  }
  const tokens = await listApiTokens(db, userId);
  for (const t of tokens) ids.add(t.id);
  return { ids, snapshot: JSON.stringify({ data: backup.data, tokens }) };
}

describe("user isolation: no operation reaches another user's data", () => {
  let db: Db;
  let owner: SeededIds & { tokenId: string; userId: string; token: string };
  let intruder: { userId: string };

  beforeEach(async () => {
    db = await openTestDb();
    const ownerId = await createUser(db, "owner@example.com");
    const seeded = await seedUserData(db, ownerId);
    const t = await createApiToken(db, ownerId, { name: "owner", access: "write" });
    owner = { ...seeded, userId: ownerId, token: t.token, tokenId: t.summary.id };
    intruder = { userId: await createUser(db, "intruder@example.com") };
    await seedUserData(db, intruder.userId); // the intruder has data of their own, too
  });

  it("has a fixture for every operation", () => {
    for (const o of OPERATIONS) expect(ISOLATION_FIXTURES[o.name], o.name).toBeTypeOf("function");
  });

  for (const operation of OPERATIONS) {
    it(`${operation.name}`, async () => {
      const fixture = ISOLATION_FIXTURES[operation.name](owner);
      const { input, ownerError } =
        "ownerError" in fixture && "input" in fixture
          ? (fixture as { input: Record<string, unknown>; ownerError: string })
          : { input: fixture, ownerError: undefined };
      const body = operation.access === "destructive" ? { ...input, confirm: true } : input;
      const before = await ownerFootprint(db, owner.userId);

      // Any attempt to name a user is refused outright.
      const intruderToken = (
        await createApiToken(db, intruder.userId, { name: "i", access: "write" })
      ).token;
      const named = await call(db, `ops/${operation.name}`, {
        token: intruderToken,
        body: { ...body, userId: owner.userId },
      });
      expect(named.json.error?.code, "userId must be rejected").toBe("invalid_input");

      // As the intruder, with the owner's ids: nothing of the owner's comes back or changes.
      const res = await call(db, `ops/${operation.name}`, { token: intruderToken, body });
      if (res.json.ok) {
        const text = JSON.stringify(res.json.data);
        for (const id of before.ids) expect(text, `leaked ${id}`).not.toContain(id);
      } else {
        expect(["not_found", "invalid_input"], res.json.error?.message).toContain(
          res.json.error?.code,
        );
      }
      const after = await ownerFootprint(db, owner.userId);
      expect(after.snapshot, "owner's data changed").toBe(before.snapshot);

      // As the owner, the same input works — so the fixture really points at their data.
      const own = await call(db, `ops/${operation.name}`, { token: owner.token, body });
      if (ownerError) expect(own.json.error?.code).toBe(ownerError);
      else expect(own.json.error, `owner call failed`).toBeUndefined();
    });
  }
});
