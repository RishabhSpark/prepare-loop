import "server-only";
import type { Db } from "@/db/client";
import { loadGmailTokens, updateGmailAccessToken } from "@/db/repos/gmail";
import { GmailClient } from "./gmail";
import { GoogleAuthError, googleClient, refreshAccessToken } from "./google";
import type { Fetch } from "./http";

/**
 * A Gmail client for a user that refreshes (and saves) the access token when it has
 * expired or Gmail rejects it.
 */
export async function gmailClientFor(
  db: Db,
  userId: string,
  fetchFn: Fetch = fetch,
): Promise<GmailClient | null> {
  const tokens = await loadGmailTokens(db, userId);
  const client = googleClient();
  if (!tokens || !client) return null;
  let current = { accessToken: tokens.accessToken, expiresAt: tokens.expiresAt };
  return new GmailClient(async (forceRefresh) => {
    if (forceRefresh || current.expiresAt.getTime() - Date.now() < 60_000) {
      try {
        current = await refreshAccessToken(fetchFn, client, tokens.refreshToken);
      } catch (error) {
        if (error instanceof GoogleAuthError) throw error;
        throw new GoogleAuthError("Couldn't refresh Gmail access", false);
      }
      await updateGmailAccessToken(db, userId, current.accessToken, current.expiresAt);
    }
    return current.accessToken;
  }, fetchFn);
}
