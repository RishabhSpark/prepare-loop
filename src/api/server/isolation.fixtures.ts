import type { OperationName } from "@/api/contract";
import type { SeededIds } from "@/db/test-seed";

/**
 * For every operation: an input that points at the *owner's* data. The isolation test
 * sends it as another user (who must get nothing of the owner's back, and must change
 * nothing of theirs), then as the owner (who must succeed — proving the input is real).
 *
 * A new operation without a fixture fails the type check and the test.
 */
export type IsolationFixture = (owner: SeededIds & { tokenId: string }) => Record<string, unknown>;

export const ISOLATION_FIXTURES: Record<OperationName, IsolationFixture> = {
  me: () => ({}),
  today: () => ({}),
  "auth.logout": () => ({}),
  "tokens.list": () => ({}),
  "tokens.revoke": (o) => ({ id: o.tokenId }),
};
