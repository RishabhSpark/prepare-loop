import { randomBytes } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { openTestDb } from "../client";
import { gmailConnections } from "../schema";
import { createUser } from "../test-helpers";
import {
  deleteGmailConnection,
  getGmailStatus,
  loadGmailTokens,
  markGmailSynced,
  saveGmailConnection,
  updateGmailAccessToken,
} from "./gmail";

beforeAll(() => {
  process.env.ENCRYPTION_KEY = randomBytes(32).toString("base64");
});

describe("gmail connection repository", () => {
  it("stores tokens encrypted and returns them decrypted", () => {
    const db = openTestDb();
    const alice = createUser(db);
    const bob = createUser(db);
    saveGmailConnection(db, alice, {
      googleEmail: "a@gmail.com",
      accessToken: "access-1",
      refreshToken: "refresh-1",
      expiresAt: new Date(1000),
      scope: "gmail.readonly",
    });
    const raw = db.select().from(gmailConnections).get()!;
    expect(raw.accessTokenEnc).not.toContain("access-1");
    expect(raw.refreshTokenEnc).not.toContain("refresh-1");
    expect(loadGmailTokens(db, alice)).toEqual({
      accessToken: "access-1",
      refreshToken: "refresh-1",
      expiresAt: new Date(1000),
    });
    expect(loadGmailTokens(db, bob)).toBeNull();

    updateGmailAccessToken(db, alice, "access-2", new Date(2000));
    markGmailSynced(db, alice, new Date(3000));
    expect(loadGmailTokens(db, alice)?.accessToken).toBe("access-2");
    expect(getGmailStatus(db, alice)).toEqual({
      googleEmail: "a@gmail.com",
      lastSyncedAt: new Date(3000),
      scope: "gmail.readonly",
    });
    deleteGmailConnection(db, alice);
    expect(getGmailStatus(db, alice)).toBeNull();
  });
});
