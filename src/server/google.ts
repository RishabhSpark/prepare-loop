import { HttpError, fetchWithRetry, type Fetch } from "./http";

/** The only Google scope the app asks for: read-only Gmail access. */
export const GMAIL_SCOPE = "https://www.googleapis.com/auth/gmail.readonly";

const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const REVOKE_URL = "https://oauth2.googleapis.com/revoke";

export type GoogleClient = { clientId: string; clientSecret: string };

export function googleClient(): GoogleClient | null {
  const clientId = process.env.AUTH_GOOGLE_ID;
  const clientSecret = process.env.AUTH_GOOGLE_SECRET;
  return clientId && clientSecret ? { clientId, clientSecret } : null;
}

export class GoogleAuthError extends Error {
  constructor(
    message: string,
    /** True when the user must connect Gmail again (revoked or expired refresh token). */
    readonly reconnect: boolean,
  ) {
    super(message);
    this.name = "GoogleAuthError";
  }
}

/** URL of Google's consent screen for Gmail read-only access with offline refresh. */
export function gmailConsentUrl(client: GoogleClient, redirectUri: string, state: string): string {
  const params = new URLSearchParams({
    client_id: client.clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: GMAIL_SCOPE,
    access_type: "offline",
    // Let the user pick which inbox to connect, and always get a refresh token.
    prompt: "consent select_account",
    include_granted_scopes: "false",
    state,
  });
  return `${AUTH_URL}?${params}`;
}

export type TokenSet = {
  accessToken: string;
  refreshToken: string;
  expiresAt: Date;
  scope: string;
};

type TokenResponse = {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  scope?: string;
  error?: string;
  error_description?: string;
};

async function tokenRequest(fetchFn: Fetch, body: Record<string, string>): Promise<TokenResponse> {
  const res = await fetchWithRetry(fetchFn, TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(body).toString(),
  });
  const json = (await res.json().catch(() => ({}))) as TokenResponse;
  if (!res.ok || !json.access_token) {
    const reconnect = json.error === "invalid_grant" || res.status === 400 || res.status === 401;
    throw new GoogleAuthError(
      json.error_description ?? json.error ?? `Google returned ${res.status}`,
      reconnect,
    );
  }
  return json;
}

/** Exchanges the consent callback's code for tokens, checking only read-only access was granted. */
export async function exchangeCode(
  fetchFn: Fetch,
  client: GoogleClient,
  code: string,
  redirectUri: string,
  now = Date.now(),
): Promise<TokenSet> {
  const json = await tokenRequest(fetchFn, {
    code,
    client_id: client.clientId,
    client_secret: client.clientSecret,
    redirect_uri: redirectUri,
    grant_type: "authorization_code",
  });
  const scopes = (json.scope ?? "").split(/\s+/).filter(Boolean);
  if (!scopes.includes(GMAIL_SCOPE)) {
    throw new GoogleAuthError("Gmail read-only access wasn't granted", true);
  }
  if (!json.refresh_token) {
    throw new GoogleAuthError("Google didn't return a refresh token; try connecting again", true);
  }
  return {
    accessToken: json.access_token!,
    refreshToken: json.refresh_token,
    expiresAt: new Date(now + (json.expires_in ?? 3600) * 1000),
    scope: scopes.join(" "),
  };
}

export async function refreshAccessToken(
  fetchFn: Fetch,
  client: GoogleClient,
  refreshToken: string,
  now = Date.now(),
): Promise<{ accessToken: string; expiresAt: Date }> {
  const json = await tokenRequest(fetchFn, {
    refresh_token: refreshToken,
    client_id: client.clientId,
    client_secret: client.clientSecret,
    grant_type: "refresh_token",
  });
  return {
    accessToken: json.access_token!,
    expiresAt: new Date(now + (json.expires_in ?? 3600) * 1000),
  };
}

/** Revokes a token at Google (best effort; used when disconnecting). */
export async function revokeToken(fetchFn: Fetch, token: string): Promise<void> {
  const res = await fetchFn(`${REVOKE_URL}?${new URLSearchParams({ token })}`, { method: "POST" });
  if (!res.ok && res.status !== 400) throw new HttpError(res.status, "Couldn't revoke the token");
}
