import { describe, expect, it } from "vitest";
import type { ProblemStatus } from "./domain";
import { isCompleted, leetcodeSlug, listProgress, normalizeTitle, questionIndex } from "./lists";

const lc = (slug: string) => `https://leetcode.com/problems/${slug}/`;

describe("leetcodeSlug", () => {
  it("reads the slug from common LeetCode link shapes", () => {
    expect(leetcodeSlug(lc("two-sum"))).toBe("two-sum");
    expect(leetcodeSlug("https://www.leetcode.com/problems/Two-Sum/description/?x=1")).toBe(
      "two-sum",
    );
    expect(leetcodeSlug("http://leetcode.cn/problems/two-sum#top")).toBe("two-sum");
  });

  it("ignores other links and empty values", () => {
    expect(leetcodeSlug("https://neetcode.io/problems/two-sum")).toBeUndefined();
    expect(leetcodeSlug("https://evil.example/?u=https://leetcode.com/problems/x")).toBeUndefined();
    expect(leetcodeSlug(null)).toBeUndefined();
    expect(leetcodeSlug(undefined)).toBeUndefined();
  });
});

describe("normalizeTitle", () => {
  it("trims, collapses whitespace and lower-cases", () => {
    expect(normalizeTitle("  Two   Sum \n")).toBe("two sum");
  });
});

describe("questionIndex", () => {
  const problems = [
    { id: "a", title: "Two Sum", url: null },
    { id: "b", title: "My renamed LRU", url: lc("lru-cache") },
  ];
  const index = questionIndex(problems);

  it("matches by slug even when titles differ", () => {
    expect(index.find({ title: "LRU Cache", url: lc("lru-cache") })?.id).toBe("b");
  });

  it("falls back to the title when the slug doesn't match", () => {
    expect(index.find({ title: "two sum", url: lc("two-sum") })?.id).toBe("a");
    expect(index.find({ title: "Two Sum", url: null })?.id).toBe("a");
  });

  it("returns undefined for unknown questions", () => {
    expect(index.find({ title: "3Sum", url: lc("3sum") })).toBeUndefined();
  });
});

describe("listProgress", () => {
  const p = (title: string, status: ProblemStatus, url: string | null = null) => ({
    title,
    url,
    status,
  });

  it("counts completed, mastered and in-bank items", () => {
    const items = [
      { title: "Two Sum", url: lc("two-sum") },
      { title: "3Sum", url: lc("3sum") },
      { title: "LRU Cache", url: lc("lru-cache") },
      { title: "Word Ladder", url: lc("word-ladder") },
    ];
    const problems = [
      p("Two Sum", "mastered"),
      p("3Sum", "revising", lc("3sum")),
      p("LRU", "backlog", lc("lru-cache")),
    ];
    const { progress, items: matched } = listProgress(items, problems);
    expect(progress).toEqual({ total: 4, completed: 2, mastered: 1, inBank: 3 });
    expect(matched.map((i) => i.problem?.status ?? null)).toEqual([
      "mastered",
      "revising",
      "backlog",
      null,
    ]);
  });

  it("is empty for an empty list", () => {
    expect(listProgress([], [p("Two Sum", "mastered")]).progress).toEqual({
      total: 0,
      completed: 0,
      mastered: 0,
      inBank: 0,
    });
  });
});

describe("isCompleted", () => {
  it("is true once solved", () => {
    expect(
      ["backlog", "in_progress", "revising", "mastered"].map((s) =>
        isCompleted(s as ProblemStatus),
      ),
    ).toEqual([false, false, true, true]);
  });
});
