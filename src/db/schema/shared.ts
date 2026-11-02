export * from "@/core/domain";

export const STAGE_EVENT_SOURCES = ["manual", "email_suggestion", "import"] as const;

export const PLAN_ITEM_STATUSES = ["pending", "done", "skipped"] as const;

let last = 0;
/**
 * The current time, strictly increasing within a process. Used for row timestamps so
 * that rows written in the same millisecond still sort in insertion order.
 */
export function monotonicNow(): Date {
  last = Math.max(Date.now(), last + 1);
  return new Date(last);
}

/** What an API token may do: read only, or read and change data. */
export const API_TOKEN_ACCESS = ["read", "write"] as const;
export type ApiTokenAccess = (typeof API_TOKEN_ACCESS)[number];

export const DEVICE_CODE_STATUSES = ["pending", "approved", "denied"] as const;

/** What a release note line is: something new, an improvement, a fix, or a known issue. */
export const RELEASE_NOTE_KINDS = ["new", "improved", "fixed", "known_issue"] as const;
export type ReleaseNoteKind = (typeof RELEASE_NOTE_KINDS)[number];
