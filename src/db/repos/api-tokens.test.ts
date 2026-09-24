import { beforeEach, describe, expect, it } from "vitest";
import { openTestDb, type Db } from "../client";
import { users } from "../schema";
import { createUser } from "../test-helpers";
import {
  createApiToken,
  decideDevice,
  findPendingDevice,
  listApiTokens,
  normalizeUserCode,
  pollDevice,
  revokeApiToken,
  revokeTokenById,
  startDeviceAuthorization,
  TOKEN_TTL_DAYS,
  verifyApiToken,
} from "./api-tokens";
import { NotFoundError } from "./errors";
import { eq } from "drizzle-orm";

const NOW = new Date("2026-09-24T12:00:00Z");
const later = (ms: number) => new Date(NOW.getTime() + ms);

describe("api tokens", () => {
  let db: Db;
  let alice: string;
  let bob: string;
  beforeEach(async () => {
    db = await openTestDb();
    alice = await createUser(db);
    bob = await createUser(db);
  });

  it("creates a token that verifies to its owner and access, and stores only a hash", async () => {
    const { token, summary } = await createApiToken(
      db,
      alice,
      { name: "laptop", access: "write" },
      NOW,
    );
    expect(token).toMatch(/^olp_[A-Za-z0-9_-]{43}$/);
    expect(summary.prefix).toBe(token.slice(0, 12));
    expect(summary.expiresAt.getTime() - NOW.getTime()).toBe(TOKEN_TTL_DAYS * 86_400_000);
    expect(await verifyApiToken(db, token, NOW)).toEqual({
      tokenId: summary.id,
      userId: alice,
      access: "write",
    });
    const stored = JSON.stringify(await db.select().from((await import("../schema")).apiTokens));
    expect(stored).not.toContain(token.slice(4));
  });

  it("rejects unknown, malformed, expired and revoked tokens", async () => {
    const { token, summary } = await createApiToken(db, alice, { name: "t", access: "read" }, NOW);
    expect(await verifyApiToken(db, "olp_" + "x".repeat(43), NOW)).toBeNull();
    expect(await verifyApiToken(db, "not a token", NOW)).toBeNull();
    expect(await verifyApiToken(db, token, later(TOKEN_TTL_DAYS * 86_400_000))).toBeNull();
    await revokeApiToken(db, alice, summary.id, NOW);
    expect(await verifyApiToken(db, token, NOW)).toBeNull();
  });

  it("stops working when the user is deleted", async () => {
    const { token } = await createApiToken(db, alice, { name: "t", access: "read" }, NOW);
    await db.delete(users).where(eq(users.id, alice));
    expect(await verifyApiToken(db, token, NOW)).toBeNull();
  });

  it("records last use at most once a minute", async () => {
    const { token } = await createApiToken(db, alice, { name: "t", access: "read" }, NOW);
    await verifyApiToken(db, token, NOW);
    await verifyApiToken(db, token, later(30_000));
    expect((await listApiTokens(db, alice, NOW))[0]!.lastUsedAt).toEqual(NOW);
    await verifyApiToken(db, token, later(61_000));
    expect((await listApiTokens(db, alice, NOW))[0]!.lastUsedAt).toEqual(later(61_000));
  });

  it("lists and revokes only your own live tokens", async () => {
    const a = await createApiToken(db, alice, { name: "a", access: "read" }, NOW);
    await createApiToken(db, bob, { name: "b", access: "write" }, NOW);
    expect((await listApiTokens(db, alice, NOW)).map((t) => t.name)).toEqual(["a"]);
    await expect(revokeApiToken(db, bob, a.summary.id, NOW)).rejects.toThrow(NotFoundError);
    expect(await verifyApiToken(db, a.token, NOW)).not.toBeNull();
    await revokeTokenById(db, a.summary.id, NOW);
    expect(await listApiTokens(db, alice, NOW)).toEqual([]);
  });

  it("validates names", async () => {
    await expect(createApiToken(db, alice, { name: " ", access: "read" })).rejects.toThrow();
    await expect(
      createApiToken(db, alice, { name: "x", access: "admin" as never }),
    ).rejects.toThrow();
  });
});

describe("device authorization", () => {
  let db: Db;
  let alice: string;
  beforeEach(async () => {
    db = await openTestDb();
    alice = await createUser(db, "alice@example.com");
  });

  it("normalises user codes", () => {
    expect(normalizeUserCode("wdjb mjht")).toBe("WDJB-MJHT");
    expect(normalizeUserCode("WDJB-MJHT")).toBe("WDJB-MJHT");
    expect(normalizeUserCode("WDJB-MJH")).toBeNull();
    expect(normalizeUserCode("AEIO-UAEI")).toBeNull(); // vowels never appear
  });

  it("goes pending → approved → token handed out exactly once", async () => {
    const start = await startDeviceAuthorization(db, "laptop", NOW);
    expect(start.userCode).toMatch(/^[A-Z]{4}-[A-Z]{4}$/);
    expect(await pollDevice(db, start.deviceCode, NOW)).toEqual({ status: "pending" });
    expect(await pollDevice(db, start.deviceCode, later(500))).toEqual({ status: "slow_down" });
    expect(await findPendingDevice(db, start.userCode.toLowerCase(), NOW)).toMatchObject({
      clientName: "laptop",
    });

    await decideDevice(
      db,
      alice,
      start.userCode,
      { approve: true, access: "read", tokenName: "CLI on laptop" },
      NOW,
    );
    expect(await findPendingDevice(db, start.userCode, NOW)).toBeNull();
    const result = await pollDevice(db, start.deviceCode, later(5000));
    expect(result).toMatchObject({
      status: "approved",
      access: "read",
      email: "alice@example.com",
    });
    const token = (result as { token: string }).token;
    expect(await verifyApiToken(db, token, later(6000))).toMatchObject({
      userId: alice,
      access: "read",
    });
    expect((await listApiTokens(db, alice, NOW))[0]!.name).toBe("CLI on laptop");

    expect(await pollDevice(db, start.deviceCode, later(9000))).toEqual({ status: "expired" });
  });

  it("can be denied, and expires", async () => {
    const a = await startDeviceAuthorization(db, "x", NOW);
    await decideDevice(db, alice, a.userCode, { approve: false }, NOW);
    expect(await pollDevice(db, a.deviceCode, NOW)).toEqual({ status: "denied" });

    const b = await startDeviceAuthorization(db, "x", NOW);
    expect(await pollDevice(db, b.deviceCode, later(11 * 60_000))).toEqual({ status: "expired" });
    await expect(
      decideDevice(db, alice, b.userCode, { approve: false }, later(11 * 60_000)),
    ).rejects.toThrow(NotFoundError);
  });

  it("rejects unknown device codes", async () => {
    expect(await pollDevice(db, "nope", NOW)).toEqual({ status: "expired" });
  });
});
