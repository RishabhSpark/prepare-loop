import type { ProblemStatus } from "./domain";

/**
 * Problem lists are shared between users, so a list item never points at anyone's problem
 * row. Instead an item "is" one of my problems when they share a LeetCode slug or, failing
 * that, a normalised title — the same rule the preset importer uses to avoid duplicates.
 */

export type QuestionRef = { title: string; url: string | null };

/** Lower-cased, trimmed title with inner whitespace collapsed. */
export function normalizeTitle(title: string): string {
  return title.trim().replace(/\s+/g, " ").toLowerCase();
}

/** The LeetCode problem slug in a link (leetcode.com or .cn, any trailing path), if any. */
export function leetcodeSlug(url: string | null | undefined): string | undefined {
  return url
    ?.match(/^https?:\/\/(?:www\.)?leetcode\.(?:com|cn)\/problems\/([^/?#]+)/i)?.[1]
    ?.toLowerCase();
}

/** Indexes problems by slug and by title, so list items can be matched against them. */
export function questionIndex<P extends QuestionRef>(problems: P[]) {
  const bySlug = new Map<string, P>();
  const byTitle = new Map<string, P>();
  for (const p of problems) {
    const slug = leetcodeSlug(p.url);
    if (slug && !bySlug.has(slug)) bySlug.set(slug, p);
    const title = normalizeTitle(p.title);
    if (!byTitle.has(title)) byTitle.set(title, p);
  }
  return {
    /** The problem this question refers to: same LeetCode slug first, then same title. */
    find(q: QuestionRef): P | undefined {
      const slug = leetcodeSlug(q.url);
      return (slug ? bySlug.get(slug) : undefined) ?? byTitle.get(normalizeTitle(q.title));
    },
  };
}

/** Solved at least once: the problem has moved on to revision or is mastered. */
export function isCompleted(status: ProblemStatus): boolean {
  return status === "revising" || status === "mastered";
}

export type ListProgress = {
  total: number;
  /** Items solved at least once (revising or mastered). */
  completed: number;
  mastered: number;
  /** Items that are in my bank at all, in any status. */
  inBank: number;
};

export type MatchedItem<I, P> = I & { problem: P | null };

/** Matches each list item to one of my problems and totals my progress on the list. */
export function listProgress<
  I extends QuestionRef,
  P extends QuestionRef & { status: ProblemStatus },
>(items: I[], problems: P[]): { progress: ListProgress; items: MatchedItem<I, P>[] } {
  const index = questionIndex(problems);
  const progress: ListProgress = { total: items.length, completed: 0, mastered: 0, inBank: 0 };
  const matched = items.map((item) => {
    const problem = index.find(item) ?? null;
    if (problem) {
      progress.inBank++;
      if (isCompleted(problem.status)) progress.completed++;
      if (problem.status === "mastered") progress.mastered++;
    }
    return { ...item, problem };
  });
  return { progress, items: matched };
}
