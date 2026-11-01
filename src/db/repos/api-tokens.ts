import { createHash, randomBytes, randomInt } from "node:crypto";
import { and, desc, eq, gt, isNull, lt } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "../client";
import { apiTokens, deviceCodes, users, type ApiTokenAccess } from "../schema";
import { NotFoundError } from "./errors";

/**
 * Personal API tokens for the CLI and agents, and the browser approval ("device") flow
 * that hands them out. Tokens look like `olp_<43 base64url chars>`; only their SHA-256
 * hash is stored, so a token can be shown exactly once.
 */

export const TOKEN_PREFIX = "olp_";
export const TOKEN_TTL_DAYS = 90;
export const DEVICE_CODE_TTL_MS = 10 * 60 * 1000;
/** Seconds the CLI waits between polls; polling faster gets `slow_down`. */
export const DEVICE_POLL_INTERVAL_S = 3;
/** Only update `last_used_at` this often, so reads don't turn into writes. */
const LAST_USED_RESOLUTION_MS = 60 * 1000;

const USER_CODE_ALPHABET = "BCDFGHJKLMNPQRSTVWXZ"; // no vowels (no words), no look-alikes

export function hashSecret(secret: string): string {
  return createHash("sha256").update(secret).digest("hex");
}

export function generateToken(): string {
  return TOKEN_PREFIX + randomBytes(32).toString("base64url");
}

export function looksLikeToken(value: string): boolean {
  return /^olp_[A-Za-z0-9_-]{43}$/.test(value);
}

/** "wdjb mjht" / "WDJBMJHT" / "wdjb-mjht" → "WDJB-MJHT"; null if it can't be a code. */
export function normalizeUserCode(input: string): string | null {
  const letters = input.toUpperCase().replace(/[^A-Z]/g, "");
  if (letters.length !== 8 || [...letters].some((c) => !USER_CODE_ALPHABET.includes(c))) {
    return null;
  }
  return `${letters.slice(0, 4)}-${letters.slice(4)}`;
}

function generateUserCode(): string {
  const letters = Array.from(
    { length: 8 },
    () => USER_CODE_ALPHABET[randomInt(USER_CODE_ALPHABET.length)],
  ).join("");
  return `${letters.slice(0, 4)}-${letters.slice(4)}`;
}

const addDays = (d: Date, days: number) => new Date(d.getTime() + days * 86_400_000);

export const tokenInputSchema = z.object({
  name: z.string().trim().min(1, "Give the token a name").max(80),
  access: z.enum(["read", "write"]),
});

export type ApiTokenSummary = {
  id: string;
  name: string;
  prefix: string;
  access: ApiTokenAccess;
  createdAt: Date;
  lastUsedAt: Date | null;
  expiresAt: Date;
};

/** Creates a token and returns its value — the only time it's ever available. */
export async function createApiToken(
  db: Db,
  userId: string,
  raw: z.input<typeof tokenInputSchema>,
  now = new Date(),
): Promise<{ token: string; summary: ApiTokenSummary }> {
  const input = tokenInputSchema.parse(raw);
  const token = generateToken();
  const row = (
    await db
      .insert(apiTokens)
      .values({
        userId,
        name: input.name,
        prefix: token.slice(0, 12),
        hash: hashSecret(token),
        access: input.access,
        createdAt: now,
        expiresAt: addDays(now, TOKEN_TTL_DAYS),
      })
      .returning()
  )[0]!;
  return { token, summary: summarize(row) };
}

function summarize(row: typeof apiTokens.$inferSelect): ApiTokenSummary {
  return {
    id: row.id,
    name: row.name,
    prefix: row.prefix,
    access: row.access,
    createdAt: row.createdAt,
    lastUsedAt: row.lastUsedAt,
    expiresAt: row.expiresAt,
  };
}

/** The user's live (not revoked, not expired) tokens, newest first. */
export async function listApiTokens(
  db: Db,
  userId: string,
  now = new Date(),
): Promise<ApiTokenSummary[]> {
  const rows = await db
    .select()
    .from(apiTokens)
    .where(
      and(eq(apiTokens.userId, userId), isNull(apiTokens.revokedAt), gt(apiTokens.expiresAt, now)),
    )
    .orderBy(desc(apiTokens.createdAt));
  return rows.map(summarize);
}

export async function revokeApiToken(db: Db, userId: string, id: string, now = new Date()) {
  const rows = await db
    .update(apiTokens)
    .set({ revokedAt: now })
    .where(and(eq(apiTokens.id, id), eq(apiTokens.userId, userId), isNull(apiTokens.revokedAt)))
    .returning({ id: apiTokens.id });
  if (rows.length === 0) throw new NotFoundError("Token");
}

export type TokenIdentity = { tokenId: string; userId: string; access: ApiTokenAccess };

/**
 * Who a presented token belongs to, or null if it's unknown, revoked, expired or its
 * user is gone. This is the only way the API learns the caller's identity.
 */
export async function verifyApiToken(
  db: Db,
  token: string,
  now = new Date(),
): Promise<TokenIdentity | null> {
  if (!looksLikeToken(token)) return null;
  const row = (
    await db
      .select({
        id: apiTokens.id,
        userId: apiTokens.userId,
        access: apiTokens.access,
        expiresAt: apiTokens.expiresAt,
        revokedAt: apiTokens.revokedAt,
        lastUsedAt: apiTokens.lastUsedAt,
      })
      .from(apiTokens)
      .innerJoin(users, eq(users.id, apiTokens.userId))
      .where(eq(apiTokens.hash, hashSecret(token)))
  )[0];
  if (!row || row.revokedAt || row.expiresAt <= now) return null;
  if (!row.lastUsedAt || now.getTime() - row.lastUsedAt.getTime() > LAST_USED_RESOLUTION_MS) {
    await db.update(apiTokens).set({ lastUsedAt: now }).where(eq(apiTokens.id, row.id));
  }
  return { tokenId: row.id, userId: row.userId, access: row.access };
}

/** Revokes the token making the request (`prepareloop logout`). */
export async function revokeTokenById(db: Db, tokenId: string, now = new Date()) {
  await db
    .update(apiTokens)
    .set({ revokedAt: now })
    .where(and(eq(apiTokens.id, tokenId), isNull(apiTokens.revokedAt)));
}

// ---------------------------------------------------------------------------
// Device authorization (RFC 8628 style)
// ---------------------------------------------------------------------------

export type DeviceStart = { deviceCode: string; userCode: string; expiresAt: Date };

export async function startDeviceAuthorization(
  db: Db,
  clientName: string,
  now = new Date(),
): Promise<DeviceStart> {
  // Housekeeping: forget codes that expired a while ago.
  await db.delete(deviceCodes).where(lt(deviceCodes.expiresAt, new Date(now.getTime() - 3600_000)));
  const deviceCode = randomBytes(32).toString("base64url");
  const expiresAt = new Date(now.getTime() + DEVICE_CODE_TTL_MS);
  for (let attempt = 0; ; attempt++) {
    const userCode = generateUserCode();
    try {
      await db.insert(deviceCodes).values({
        deviceCodeHash: hashSecret(deviceCode),
        userCode,
        clientName: clientName.trim().slice(0, 80) || "prepareloop CLI",
        expiresAt,
        createdAt: now,
      });
      return { deviceCode, userCode, expiresAt };
    } catch (error) {
      if (attempt >= 3) throw error; // a user-code collision is astronomically unlikely
    }
  }
}

export type PendingDevice = { userCode: string; clientName: string; expiresAt: Date };

/** A code that's still waiting for approval, for the /cli/authorize page. */
export async function findPendingDevice(
  db: Db,
  rawUserCode: string,
  now = new Date(),
): Promise<PendingDevice | null> {
  const userCode = normalizeUserCode(rawUserCode);
  if (!userCode) return null;
  const row = (
    await db
      .select()
      .from(deviceCodes)
      .where(
        and(
          eq(deviceCodes.userCode, userCode),
          eq(deviceCodes.status, "pending"),
          gt(deviceCodes.expiresAt, now),
        ),
      )
  )[0];
  return row
    ? { userCode: row.userCode, clientName: row.clientName, expiresAt: row.expiresAt }
    : null;
}

/** Approves or denies a pending code on behalf of the signed-in user. */
export async function decideDevice(
  db: Db,
  userId: string,
  rawUserCode: string,
  decision: { approve: true; access: ApiTokenAccess; tokenName: string } | { approve: false },
  now = new Date(),
) {
  const pending = await findPendingDevice(db, rawUserCode, now);
  if (!pending) throw new NotFoundError("Code");
  await db
    .update(deviceCodes)
    .set(
      decision.approve
        ? {
            status: "approved",
            userId,
            access: decision.access,
            tokenName: tokenInputSchema.shape.name.parse(decision.tokenName),
          }
        : { status: "denied", userId },
    )
    .where(and(eq(deviceCodes.userCode, pending.userCode), eq(deviceCodes.status, "pending")));
}

export type DevicePoll =
  | { status: "pending" | "slow_down" | "expired" | "denied" }
  | {
      status: "approved";
      token: string;
      access: ApiTokenAccess;
      expiresAt: Date;
      email: string | null;
    };

/**
 * The CLI's poll. Once approved, the token is created and returned exactly once and the
 * code is deleted, so a second poll with the same device code finds nothing.
 */
export async function pollDevice(
  db: Db,
  deviceCode: string,
  now = new Date(),
): Promise<DevicePoll> {
  const row = (
    await db
      .select()
      .from(deviceCodes)
      .where(eq(deviceCodes.deviceCodeHash, hashSecret(deviceCode)))
  )[0];
  if (!row || row.expiresAt <= now) return { status: "expired" };
  if (row.status === "denied") {
    await db.delete(deviceCodes).where(eq(deviceCodes.id, row.id));
    return { status: "denied" };
  }
  if (row.status === "pending") {
    const tooSoon =
      row.lastPolledAt &&
      now.getTime() - row.lastPolledAt.getTime() < (DEVICE_POLL_INTERVAL_S - 1) * 1000;
    await db.update(deviceCodes).set({ lastPolledAt: now }).where(eq(deviceCodes.id, row.id));
    return { status: tooSoon ? "slow_down" : "pending" };
  }
  // Approved: claim the row first so two concurrent polls can't both mint a token.
  const claimed = await db
    .delete(deviceCodes)
    .where(and(eq(deviceCodes.id, row.id), eq(deviceCodes.status, "approved")))
    .returning({ id: deviceCodes.id });
  if (claimed.length === 0 || !row.userId || !row.access) return { status: "expired" };
  const { token, summary } = await createApiToken(
    db,
    row.userId,
    { name: row.tokenName ?? row.clientName, access: row.access },
    now,
  );
  const user = (
    await db.select({ email: users.email }).from(users).where(eq(users.id, row.userId))
  )[0];
  return {
    status: "approved",
    token,
    access: summary.access,
    expiresAt: summary.expiresAt,
    email: user?.email ?? null,
  };
}
