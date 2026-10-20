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

/**
 * The problems that can be offered as new work: my own (no list's follow added them), ones
 * a followed list added, and ones on a followed list. Problems added by a list I've since
 * unfollowed stay in the bank, with their progress, but aren't offered.
 */
export function problemsInScope<P extends QuestionRef & { id: string }>(
  problems: P[],
  originsByProblem: Map<string, string[]>,
  followedListIds: Set<string>,
  followedLists: QuestionRef[][],
): P[] {
  const index = questionIndex(problems);
  const onFollowedList = new Set<string>();
  for (const items of followedLists) {
    for (const item of items) {
      const p = index.find(item);
      if (p) onFollowedList.add(p.id);
    }
  }
  return problems.filter((p) => {
    const origins = originsByProblem.get(p.id) ?? [];
    return (
      origins.length === 0 ||
      origins.some((listId) => followedListIds.has(listId)) ||
      onFollowedList.has(p.id)
    );
  });
}

export type BacklogCandidate = QuestionRef & {
  id: string;
  /** Manual bump; higher comes first. */
  backlogPriority: number;
  /** Epoch ms; older comes first. */
  createdAt: number;
};

/**
 * The order new problems are picked in: manual priority first, then problems that appear in
 * followed lists — earliest-followed list first, in list order — then everything else,
 * oldest first. Returns each problem's position (0 = first).
 */
export function backlogRanks<P extends BacklogCandidate>(
  problems: P[],
  followedLists: QuestionRef[][],
): Map<string, number> {
  const index = questionIndex(problems);
  const listRank = new Map<string, number>();
  for (const items of followedLists) {
    for (const item of items) {
      const p = index.find(item);
      if (p && !listRank.has(p.id)) listRank.set(p.id, listRank.size);
    }
  }
  const sorted = [...problems].sort(
    (a, b) =>
      b.backlogPriority - a.backlogPriority ||
      (listRank.get(a.id) ?? Infinity) - (listRank.get(b.id) ?? Infinity) ||
      a.createdAt - b.createdAt,
  );
  return new Map(sorted.map((p, i) => [p.id, i]));
}
