/** Enumerations shared by business logic and the database schema. */

export const DIFFICULTIES = ["easy", "medium", "hard"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export const PROBLEM_STATUSES = ["backlog", "in_progress", "revising", "mastered"] as const;
export type ProblemStatus = (typeof PROBLEM_STATUSES)[number];

/** Who can see a problem list: only its owner, or every signed-in user. */
export const LIST_VISIBILITIES = ["private", "public"] as const;
export type ListVisibility = (typeof LIST_VISIBILITIES)[number];

export const ATTEMPT_RESULTS = ["failed", "hints", "clean"] as const;
export type AttemptResult = (typeof ATTEMPT_RESULTS)[number];

export const PATTERN_STUDY_STATUSES = ["not_started", "studying", "comfortable"] as const;
export type PatternStudyStatus = (typeof PATTERN_STUDY_STATUSES)[number];

export const APPLICATION_STAGES = [
  "wishlist",
  "applied",
  "recruiter_screen",
  "technical_screen",
  "onsite",
  "offer",
  "rejected",
  "withdrawn",
] as const;
export type ApplicationStage = (typeof APPLICATION_STAGES)[number];

/** Stages where the process is over and no follow-up is expected. */
export const CLOSED_STAGES: readonly ApplicationStage[] = ["rejected", "withdrawn"];

export const APPLICATION_SOURCES = [
  "referral",
  "cold_outreach",
  "job_board",
  "recruiter_inbound",
  "other",
] as const;
export type ApplicationSource = (typeof APPLICATION_SOURCES)[number];

export const COMPANY_TIERS = [1, 2, 3] as const;
export type CompanyTier = (typeof COMPANY_TIERS)[number];

export const ROUND_TYPES = [
  "dsa",
  "system_design",
  "behavioral",
  "practical",
  "hiring_manager",
  "other",
] as const;
export type RoundType = (typeof ROUND_TYPES)[number];

export const INTERVIEW_OUTCOMES = ["pending", "passed", "failed", "unknown"] as const;
export type InterviewOutcome = (typeof INTERVIEW_OUTCOMES)[number];

/** What a piece of feedback is, and where it stands. */
export const FEEDBACK_KINDS = ["bug", "feature"] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];
export const FEEDBACK_STATUSES = ["open", "planned", "in_progress", "done", "declined"] as const;
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number];
