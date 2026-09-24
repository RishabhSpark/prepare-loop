import { diffDays, type ISODate } from "./dates";

/** The most recent date with any system design work (practice or concept review), or null. */
export function lastSdActivityDate(dates: Iterable<ISODate>): ISODate | null {
  let latest: ISODate | null = null;
  for (const d of dates) if (latest === null || d > latest) latest = d;
  return latest;
}

/** Whole days since `date`, or null if it never happened. */
export function daysSince(date: ISODate | null, today: ISODate): number | null {
  return date === null ? null : diffDays(date, today);
}

export type ReviewableConcept = {
  name: string;
  confidence: number;
  lastReviewedDate: ISODate | null;
};

/**
 * Order in which concepts most need review: lowest confidence first, then never reviewed,
 * then least recently reviewed, then by name.
 */
export function conceptReviewOrder<T extends ReviewableConcept>(concepts: T[]): T[] {
  return [...concepts].sort((a, b) => {
    if (a.confidence !== b.confidence) return a.confidence - b.confidence;
    if (a.lastReviewedDate !== b.lastReviewedDate) {
      if (a.lastReviewedDate === null) return -1;
      if (b.lastReviewedDate === null) return 1;
      return a.lastReviewedDate < b.lastReviewedDate ? -1 : 1;
    }
    return a.name.localeCompare(b.name);
  });
}

export const CONFIDENCE_LABELS: Record<number, string> = {
  1: "Shaky",
  2: "Basic",
  3: "Okay",
  4: "Good",
  5: "Solid",
};
