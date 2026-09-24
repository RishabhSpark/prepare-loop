import { describe, expect, it, vi } from "vitest";
import {
  GMAIL_SCOPE,
  GoogleAuthError,
  exchangeCode,
  gmailConsentUrl,
  refreshAccessToken,
} from "./google";

const client = { clientId: "id", clientSecret: "secret" };
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

describe("google oauth", () => {
  it("asks only for gmail.readonly with offline access", () => {
    const url = new URL(gmailConsentUrl(client, "http://localhost:3000/api/gmail/callback", "st"));
    expect(url.searchParams.get("scope")).toBe(GMAIL_SCOPE);
    expect(url.searchParams.get("access_type")).toBe("offline");
    expect(url.searchParams.get("state")).toBe("st");
  });

  it("exchanges a code for tokens", async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValue(
        json(200, { access_token: "a", refresh_token: "r", expires_in: 3600, scope: GMAIL_SCOPE }),
      );
    const tokens = await exchangeCode(fetchFn, client, "code", "http://cb", 1_000);
    expect(tokens).toEqual({
      accessToken: "a",
      refreshToken: "r",
      expiresAt: new Date(3_601_000),
      scope: GMAIL_SCOPE,
    });
    const body = new URLSearchParams(fetchFn.mock.calls[0]![1].body as string);
    expect(body.get("grant_type")).toBe("authorization_code");
  });

  it("refuses tokens without read-only Gmail scope or a refresh token", async () => {
    const noScope = vi
      .fn()
      .mockResolvedValue(json(200, { access_token: "a", refresh_token: "r", scope: "email" }));
    await expect(exchangeCode(noScope, client, "c", "cb")).rejects.toThrow(/read-only access/);
    const noRefresh = vi
      .fn()
      .mockResolvedValue(json(200, { access_token: "a", scope: GMAIL_SCOPE }));
    await expect(exchangeCode(noRefresh, client, "c", "cb")).rejects.toThrow(/refresh token/);
  });

  it("refreshes, and flags a revoked grant as needing reconnection", async () => {
    const ok = vi.fn().mockResolvedValue(json(200, { access_token: "new", expires_in: 60 }));
    expect(await refreshAccessToken(ok, client, "r", 0)).toEqual({
      accessToken: "new",
      expiresAt: new Date(60_000),
    });
    const revoked = vi.fn().mockResolvedValue(json(400, { error: "invalid_grant" }));
    const error = await refreshAccessToken(revoked, client, "r").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(GoogleAuthError);
    expect((error as GoogleAuthError).reconnect).toBe(true);
  });
});
