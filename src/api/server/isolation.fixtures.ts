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
  // DSA
  "problems.list": (o) => ({ pattern: o.patternId }),
  "problems.show": (o) => ({ problem: o.problemId }),
  "problems.due": () => ({}),
  "attempts.list": (o) => ({ problem: o.problemId }),
  "patterns.list": () => ({}),
  "lists.browse": () => ({}),
  "lists.following": () => ({}),
  "lists.show": (o) => ({ list: o.listId }),
  // System design
  "concepts.list": () => ({ needsReview: true }),
  "concepts.show": (o) => ({ concept: o.conceptId }),
  "practice.list": () => ({}),
  "questions.list": () => ({}),
  // Job search
  "applications.list": (o) => ({ company: o.companyId }),
  "applications.show": (o) => ({ application: o.applicationId }),
  "companies.list": () => ({}),
  "companies.show": (o) => ({ company: o.companyId }),
  "contacts.list": (o) => ({ company: o.companyId }),
  "interviews.list": (o) => ({ application: o.applicationId }),
  "interviews.show": (o) => ({ interview: o.interviewId }),
  "stories.list": () => ({}),
  "stories.show": (o) => ({ story: o.storyId }),
  "stories.tags": () => ({}),
  "mocks.list": () => ({}),
  "offers.list": () => ({}),
  "inbox.list": () => ({}),
  "inbox.status": () => ({}),
  // Insight and settings
  stats: () => ({}),
  "weekly.show": () => ({ week: "2026-09-24" }),
  "plan.show": () => ({ date: "2026-09-24" }),
  "settings.show": () => ({}),
  search: () => ({ text: "a" }),
};
