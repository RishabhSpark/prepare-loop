import * as core from "./core";
import * as dsa from "./dsa";
import * as feedback from "./feedback";
import * as dsaWrites from "./dsa-writes";
import * as insight from "./insight";
import * as insightWrites from "./insight-writes";
import * as jobs from "./jobs";
import * as jobsWrites from "./jobs-writes";
import * as releases from "./releases";
import * as sd from "./sd";
import * as sdWrites from "./sd-writes";
import type { Operation } from "./define";

function isOperation<T>(value: T): value is Extract<T, Operation> {
  return typeof value === "object" && value !== null && "name" in value && "input" in value;
}

export * from "./define";

/**
 * Bumped whenever an operation is added, removed or changes its input. The app reports
 * it on every response; the CLI compares it with the version it was built for.
 */
export const CONTRACT_VERSION = 6;

export const OPERATIONS = [
  core.me,
  core.today,
  core.logout,
  core.listTokens,
  core.revokeToken,
  // DSA
  dsa.listProblems,
  dsa.showProblem,
  dsa.revision,
  dsa.listAttempts,
  dsa.listPatterns,
  dsa.browseLists,
  dsa.followedLists,
  dsa.showList,
  ...Object.values(dsaWrites).filter(isOperation),
  // System design
  sd.listConcepts,
  sd.showConcept,
  sd.listPractice,
  sd.listQuestions,
  ...Object.values(sdWrites).filter(isOperation),
  // Job search
  jobs.listApplications,
  jobs.showApplication,
  jobs.listCompanies,
  jobs.showCompany,
  jobs.listContacts,
  jobs.listInterviews,
  jobs.showInterview,
  jobs.listStories,
  jobs.showStory,
  jobs.listTags,
  jobs.listMocks,
  jobs.listOffers,
  ...Object.values(jobsWrites).filter(isOperation),
  // Insight and settings
  insight.stats,
  insight.weekly,
  insight.showPlan,
  insight.showSettings,
  insight.search,
  ...Object.values(insightWrites).filter(isOperation),
  // Release notes
  releases.listReleases,
  // Feedback
  feedback.listFeedback,
  feedback.submitFeedback,
] as const;

export type AnyOperation = (typeof OPERATIONS)[number];
export type OperationName = AnyOperation["name"];
export type OperationByName<N extends OperationName> = Extract<AnyOperation, { name: N }>;

const BY_NAME = new Map<string, Operation>(OPERATIONS.map((o) => [o.name, o as Operation]));

export function findOperation(name: string): Operation | undefined {
  return BY_NAME.get(name);
}
