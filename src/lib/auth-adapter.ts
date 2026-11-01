import type { Adapter, AdapterAccount } from "next-auth/adapters";

/**
 * Prepare Loop signs people in with Google or GitHub only to learn who they are, so it has
 * no use for the provider's access, refresh or ID tokens. Auth.js stores them by default;
 * this wrapper drops them before they reach the database.
 */
export function withoutProviderTokens(adapter: Adapter): Adapter {
  return {
    ...adapter,
    linkAccount: (account: AdapterAccount) => {
      const rest = { ...account };
      delete rest.access_token;
      delete rest.refresh_token;
      delete rest.id_token;
      delete rest.session_state;
      return adapter.linkAccount!(rest);
    },
  };
}
