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
  it("stores tokens encrypted and returns them decrypted", async () => {
    const db = await openTestDb();
    const alice = await createUser(db);
    const bob = await createUser(db);
    await saveGmailConnection(db, alice, {
      googleEmail: "a@gmail.com",
      accessToken: "access-1",
      refreshToken: "refresh-1",
      expiresAt: new Date(1000),
      scope: "gmail.readonly",
    });
    const raw = (await db.select().from(gmailConnections))[0]!;
    expect(raw.accessTokenEnc).not.toContain("access-1");
    expect(raw.refreshTokenEnc).not.toContain("refresh-1");
    expect(await loadGmailTokens(db, alice)).toEqual({
      accessToken: "access-1",
      refreshToken: "refresh-1",
      expiresAt: new Date(1000),
    });
    expect(await loadGmailTokens(db, bob)).toBeNull();

    await updateGmailAccessToken(db, alice, "access-2", new Date(2000));
    await markGmailSynced(db, alice, new Date(3000));
    expect((await loadGmailTokens(db, alice))?.accessToken).toBe("access-2");
    expect(await getGmailStatus(db, alice)).toEqual({
      googleEmail: "a@gmail.com",
      lastSyncedAt: new Date(3000),
      scope: "gmail.readonly",
    });
    await deleteGmailConnection(db, alice);
    expect(await getGmailStatus(db, alice)).toBeNull();
  });
});
