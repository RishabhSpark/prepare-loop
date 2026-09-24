import type { ApplicationSource, CompanyTier, InterviewOutcome, RoundType } from "@/core/domain";

export { STAGE_LABELS } from "@/core/pipeline";

export const TIER_LABELS: Record<CompanyTier, string> = {
  1: "Tier 1 · Dream",
  2: "Tier 2 · Target",
  3: "Tier 3 · Practice",
};

export const SOURCE_LABELS: Record<ApplicationSource, string> = {
  referral: "Referral",
  cold_outreach: "Cold outreach",
  job_board: "Job board",
  recruiter_inbound: "Recruiter inbound",
  other: "Other",
};

export const ROUND_LABELS: Record<RoundType, string> = {
  dsa: "DSA",
  system_design: "System design",
  behavioral: "Behavioral",
  practical: "Practical / take-home",
  hiring_manager: "Hiring manager",
  other: "Other",
};

export const OUTCOME_LABELS: Record<InterviewOutcome, string> = {
  pending: "Pending",
  passed: "Passed",
  failed: "Didn't pass",
  unknown: "Unknown",
};
