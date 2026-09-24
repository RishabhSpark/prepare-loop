import { eq } from "drizzle-orm";
import { decrypt, encrypt } from "@/lib/crypto";
import type { Db } from "../client";
import { gmailConnections } from "../schema";

export type GmailStatus = { googleEmail: string; lastSyncedAt: Date | null; scope: string } | null;
export type GmailTokens = { accessToken: string; refreshToken: string; expiresAt: Date };

export async function getGmailStatus(db: Db, userId: string): Promise<GmailStatus> {
  const row = (
    await db.select().from(gmailConnections).where(eq(gmailConnections.userId, userId))
  )[0];
  return row
    ? { googleEmail: row.googleEmail, lastSyncedAt: row.lastSyncedAt, scope: row.scope }
    : null;
}

export async function loadGmailTokens(db: Db, userId: string): Promise<GmailTokens | null> {
  const row = (
    await db.select().from(gmailConnections).where(eq(gmailConnections.userId, userId))
  )[0];
  if (!row) return null;
  return {
    accessToken: decrypt(row.accessTokenEnc),
    refreshToken: decrypt(row.refreshTokenEnc),
    expiresAt: row.expiresAt,
  };
}

export async function saveGmailConnection(
  db: Db,
  userId: string,
  c: {
    googleEmail: string;
    accessToken: string;
    refreshToken: string;
    expiresAt: Date;
    scope: string;
  },
) {
  const values = {
    googleEmail: c.googleEmail,
    accessTokenEnc: encrypt(c.accessToken),
    refreshTokenEnc: encrypt(c.refreshToken),
    expiresAt: c.expiresAt,
    scope: c.scope,
  };
  await db
    .insert(gmailConnections)
    .values({ userId, ...values })
    .onConflictDoUpdate({
      target: gmailConnections.userId,
      set: { ...values, updatedAt: new Date() },
    });
}

export async function updateGmailAccessToken(
  db: Db,
  userId: string,
  accessToken: string,
  expiresAt: Date,
) {
  await db
    .update(gmailConnections)
    .set({ accessTokenEnc: encrypt(accessToken), expiresAt, updatedAt: new Date() })
    .where(eq(gmailConnections.userId, userId));
}

export async function markGmailSynced(db: Db, userId: string, at: Date) {
  await db
    .update(gmailConnections)
    .set({ lastSyncedAt: at })
    .where(eq(gmailConnections.userId, userId));
}

export async function deleteGmailConnection(db: Db, userId: string) {
  await db.delete(gmailConnections).where(eq(gmailConnections.userId, userId));
}
