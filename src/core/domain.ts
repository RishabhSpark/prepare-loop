/** Enumerations shared by business logic and the database schema. */

export const DIFFICULTIES = ["easy", "medium", "hard"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export const PROBLEM_STATUSES = ["backlog", "in_progress", "revising", "mastered"] as const;
export type ProblemStatus = (typeof PROBLEM_STATUSES)[number];

export const ATTEMPT_RESULTS = ["failed", "hints", "clean"] as const;
export type AttemptResult = (typeof ATTEMPT_RESULTS)[number];

export const PATTERN_STUDY_STATUSES = ["not_started", "studying", "comfortable"] as const;
export type PatternStudyStatus = (typeof PATTERN_STUDY_STATUSES)[number];
