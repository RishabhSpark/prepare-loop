import type { Adapter, AdapterAccount } from "next-auth/adapters";
import { describe, expect, it, vi } from "vitest";
import { withoutProviderTokens } from "./auth-adapter";

describe("withoutProviderTokens", () => {
  it("links the account without the provider's tokens, keeping the identity", async () => {
    const linkAccount = vi.fn();
    const adapter = withoutProviderTokens({ linkAccount, getUser: vi.fn() } as unknown as Adapter);
    const account: AdapterAccount = {
      userId: "u1",
      type: "oidc",
      provider: "google",
      providerAccountId: "123",
      access_token: "ya29.secret",
      refresh_token: "1//secret",
      id_token: "eyJ.secret",
      session_state: "s",
      scope: "openid email profile",
      token_type: "bearer",
      expires_at: 1,
    };
    await adapter.linkAccount!(account);
    expect(linkAccount).toHaveBeenCalledWith({
      userId: "u1",
      type: "oidc",
      provider: "google",
      providerAccountId: "123",
      scope: "openid email profile",
      token_type: "bearer",
      expires_at: 1,
    });
    expect(account.access_token).toBe("ya29.secret"); // the caller's object is untouched
  });

  it("passes every other adapter method through", () => {
    const getUser = vi.fn();
    const adapter = withoutProviderTokens({ linkAccount: vi.fn(), getUser } as unknown as Adapter);
    expect(adapter.getUser).toBe(getUser);
  });
});
