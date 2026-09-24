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
  "problems.add": (o) => ({
    title: "Isolation probe",
    difficulty: "easy",
    patterns: [o.patternId],
  }),
  "problems.update": (o) => ({ problem: o.problemId, title: "Renamed" }),
  "problems.delete": (o) => ({ problem: o.otherProblemId }),
  "problems.unmaster": (o) => ({ problem: o.problemId }),
  "attempts.log": (o) => ({ problem: o.problemId, result: "hints" }),
  "attempts.update": (o) => ({ attempt: o.attemptId, notes: "edited" }),
  "attempts.delete": (o) => ({ attempt: o.attemptId }),
  "patterns.add": () => ({ name: "Isolation probe" }),
  "patterns.rename": (o) => ({ pattern: o.patternId, name: "Renamed" }),
  "patterns.status": (o) => ({ pattern: o.patternId, status: "comfortable" }),
  "patterns.move": (o) => ({ pattern: o.otherPatternId, by: -1 }),
  "patterns.delete": (o) => ({ pattern: o.otherPatternId }),
  "lists.follow": (o) => ({ list: o.listId }),
  "lists.unfollow": (o) => ({ list: o.listId }),
  "lists.create": () => ({ title: "Isolation probe" }),
  "lists.update": (o) => ({ list: o.listId, title: "Renamed" }),
  "lists.delete": (o) => ({ list: o.listId }),
  "lists.copy": (o) => ({ list: o.listId }),
  "lists.add-question": (o) => ({ list: o.listId, title: "Probe", difficulty: "easy" }),
  "lists.add-problems": (o) => ({ list: o.listId, problems: [o.otherProblemId] }),
  "lists.take-item": (o) => ({ item: o.listItemId }),
  "lists.remove-item": (o) => ({ item: o.listItemId }),
  "lists.move-item": (o) => ({ item: o.listItemId, by: 1 }),
  // System design
  "concepts.list": () => ({ needsReview: true }),
  "concepts.show": (o) => ({ concept: o.conceptId }),
  "practice.list": () => ({}),
  "questions.list": () => ({}),
  "concepts.add": () => ({ name: "Isolation probe", confidence: 2 }),
  "concepts.update": (o) => ({ concept: o.conceptId, confidence: 5 }),
  "concepts.delete": (o) => ({ concept: o.conceptId }),
  "concepts.review": (o) => ({ concept: o.conceptId, confidence: 4 }),
  "concepts.import-presets": () => ({}),
  "practice.log": () => ({ question: "Design a probe", rating: 3 }),
  "practice.update": (o) => ({ entry: o.practiceId, rating: 5 }),
  "practice.delete": (o) => ({ entry: o.practiceId }),
  "questions.add": () => ({ name: "Design a probe", difficulty: "easy" }),
  "questions.update": (o) => ({ question: o.questionId, difficulty: "hard" }),
  "questions.delete": (o) => ({ question: o.questionId }),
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
