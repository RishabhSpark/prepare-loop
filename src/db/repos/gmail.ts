import { eq } from "drizzle-orm";
import { decrypt, encrypt } from "@/lib/crypto";
import type { Db } from "../client";
import { gmailConnections } from "../schema";

export type GmailStatus = { googleEmail: string; lastSyncedAt: Date | null; scope: string } | null;
export type GmailTokens = { accessToken: string; refreshToken: string; expiresAt: Date };

export function getGmailStatus(db: Db, userId: string): GmailStatus {
  const row = db.select().from(gmailConnections).where(eq(gmailConnections.userId, userId)).get();
  return row
    ? { googleEmail: row.googleEmail, lastSyncedAt: row.lastSyncedAt, scope: row.scope }
    : null;
}

export function loadGmailTokens(db: Db, userId: string): GmailTokens | null {
  const row = db.select().from(gmailConnections).where(eq(gmailConnections.userId, userId)).get();
  if (!row) return null;
  return {
    accessToken: decrypt(row.accessTokenEnc),
    refreshToken: decrypt(row.refreshTokenEnc),
    expiresAt: row.expiresAt,
  };
}

export function saveGmailConnection(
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
  db.insert(gmailConnections)
    .values({ userId, ...values })
    .onConflictDoUpdate({
      target: gmailConnections.userId,
      set: { ...values, updatedAt: new Date() },
    })
    .run();
}

export function updateGmailAccessToken(
  db: Db,
  userId: string,
  accessToken: string,
  expiresAt: Date,
) {
  db.update(gmailConnections)
    .set({ accessTokenEnc: encrypt(accessToken), expiresAt, updatedAt: new Date() })
    .where(eq(gmailConnections.userId, userId))
    .run();
}

export function markGmailSynced(db: Db, userId: string, at: Date) {
  db.update(gmailConnections)
    .set({ lastSyncedAt: at })
    .where(eq(gmailConnections.userId, userId))
    .run();
}

export function deleteGmailConnection(db: Db, userId: string) {
  db.delete(gmailConnections).where(eq(gmailConnections.userId, userId)).run();
}
