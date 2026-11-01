import { beforeEach, describe, expect, it } from "vitest";
import { BackupError, exportUserData, restoreUserData, type Backup } from "./backup";
import { openTestDb, type Db } from "./client";
import { createUser } from "./test-helpers";
import { unmasterProblem } from "./repos/attempts";
import { seedUserData } from "./test-seed";

const today = "2026-09-24";

const seed = (db: Db, userId: string) => seedUserData(db, userId, today);

/** Replaces ids with stable placeholders so two backups can be compared. */
function normalize(backup: Backup) {
  const names = new Map<string, string>();
  const name = (id: string) => {
    if (!names.has(id)) names.set(id, `#${names.size}`);
    return names.get(id)!;
  };
  const data: Record<string, unknown[]> = {};
  for (const [table, rows] of Object.entries(backup.data)) {
    data[table] = (rows ?? []).map((row) =>
      Object.fromEntries(
        Object.entries(row).map(([k, v]) => [
          k,
          (k === "id" || k.endsWith("Id")) && typeof v === "string" ? name(v) : v,
        ]),
      ),
    );
  }
  // Row order within link tables follows their index, so compare as sets.
  for (const rows of Object.values(data))
    rows.sort((x, y) => JSON.stringify(x).localeCompare(JSON.stringify(y)));
  return data;
}

describe("backup", () => {
  let db: Db;
  let alice: string;
  let bob: string;

  beforeEach(async () => {
    db = await openTestDb();
    alice = await createUser(db);
    bob = await createUser(db);
  });

  it("exports every table with rows and no user ids or auth data", async () => {
    await seed(db, alice);
    const backup = await exportUserData(db, alice, new Date("2026-09-24T10:00:00Z"));
    expect(backup).toMatchObject({
      app: "prepare-loop",
      version: 1,
      exportedAt: "2026-09-24T10:00:00.000Z",
    });
    for (const [table, rows] of Object.entries(backup.data)) {
      expect(rows?.length, table).toBeGreaterThan(0);
    }
    const json = JSON.stringify(backup);
    expect(json).not.toContain(alice);
    expect(json).not.toMatch(/session|access_token/);
  });

  it("round-trips: export → wipe → import reproduces identical data", async () => {
    await seed(db, alice);
    const before = await exportUserData(db, alice);
    const counts = await restoreUserData(db, alice, JSON.parse(JSON.stringify(before)));
    expect(counts.problems).toBe(2);
    const after = await exportUserData(db, alice);
    expect(normalize(after)).toEqual(normalize(before));
    // Fresh ids were assigned.
    expect(after.data.problems?.[0]?.id).not.toBe(before.data.problems?.[0]?.id);
  });

  it("restores into another account without touching the original", async () => {
    await seed(db, alice);
    const backup = JSON.parse(JSON.stringify(await exportUserData(db, alice)));
    await restoreUserData(db, bob, backup);
    expect(normalize(await exportUserData(db, bob))).toEqual(
      normalize(await exportUserData(db, alice)),
    );
    await restoreUserData(db, bob, { app: "prepare-loop", version: 1, exportedAt: "", data: {} });
    expect((await exportUserData(db, bob)).data.problems).toEqual([]);
    expect((await exportUserData(db, alice)).data.problems).toHaveLength(2);
  });

  it("keeps un-mastering history through a restore", async () => {
    const { problemId } = await seed(db, alice);
    await unmasterProblem(db, alice, problemId, today);
    const before = await exportUserData(db, alice);
    await restoreUserData(db, alice, JSON.parse(JSON.stringify(before)));
    expect(
      (await exportUserData(db, alice)).data.problems?.find((p) => p.title === "Two Sum"),
    ).toMatchObject({
      status: "revising",
      unmasteredOn: today,
    });
  });

  it("rejects invalid backups and changes nothing", async () => {
    await seed(db, alice);
    const good = JSON.parse(JSON.stringify(await exportUserData(db, alice))) as Backup;
    const expectRejected = async (raw: unknown, message: RegExp) => {
      await expect(async () => await restoreUserData(db, alice, raw)).rejects.toThrow(message);
      expect((await exportUserData(db, alice)).data.problems).toHaveLength(2);
    };
    await expectRejected({ app: "other", version: 1, data: {} }, /isn't a Prepare Loop backup/);
    // A backup exported before the rebrand is still a valid backup.
    await expect(restoreUserData(db, alice, { ...good, app: "offer-loop" })).resolves.toBeDefined();
    await expectRejected({ ...good, version: 99 }, /Unsupported backup version/);
    await expectRejected({ ...good, data: { ...good.data, hackers: [] } }, /Unknown section/);
    await expectRejected(
      {
        ...good,
        data: { ...good.data, problems: [{ ...good.data.problems![0], difficulty: "insane" }] },
      },
      /problems row 1/,
    );
    await expectRejected(
      {
        ...good,
        data: { ...good.data, attempts: [{ ...good.data.attempts![0], problemId: "missing" }] },
      },
      /missing problemId/,
    );
    await expect(async () => await restoreUserData(db, alice, "not json")).rejects.toThrow(
      BackupError,
    );
  });
});
