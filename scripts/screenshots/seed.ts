/**
 * Builds the demo account the product screenshots are taken from: a throwaway SQLite file
 * with one user, a signed-in session and about six weeks of believable interview prep.
 *
 *   npm run screenshots:seed        (writes prepare-loop-demo.db, git-ignored like every *.db)
 *
 * Everything goes through the real operation handlers, the same ones the web app and the
 * CLI use, so the screens show what the app actually does with this data. Only the streak
 * history is written directly, because a plan for a past day can't be built through the API.
 *
 * Run with `--conditions=react-server` (the npm script does) so `server-only` resolves.
 */
import { randomUUID } from "node:crypto";
import { existsSync, rmSync } from "node:fs";
import { HANDLERS } from "../../src/api/server/handlers";
import { createContext } from "../../src/api/server/context";
import type { OperationName } from "../../src/api/contract";
import { findOperation } from "../../src/api/contract";
import { addDays, type ISODate } from "../../src/core/dates";
import { withDefaultTunables } from "../../src/core/settings";
import { closeDb, openDb, type Db } from "../../src/db/client";
import { hashSecret, TOKEN_TTL_DAYS } from "../../src/db/repos/api-tokens";
import * as schema from "../../src/db/schema/sqlite";

import { DEMO_CLI_TOKEN, DEMO_DB, DEMO_SESSION_TOKEN } from "./demo";

const today = new Date().toISOString().slice(0, 10) as ISODate;
const day = (offset: number) => addDays(today, offset);

/** A Thursday a little ahead, for the onsite the plan preps for. */
function nextWeekday(weekday: number, minAhead = 1): ISODate {
  for (let i = minAhead; i < minAhead + 7; i++) {
    if (new Date(`${day(i)}T00:00:00Z`).getUTCDay() === weekday) return day(i);
  }
  return day(minAhead);
}

const PATTERNS = [
  "Arrays & Hashing",
  "Two Pointers",
  "Sliding Window",
  "Binary Search",
  "Linked Lists",
  "Trees",
  "Heaps",
  "Graphs",
  "Topological Sort",
  "Intervals",
  "Dynamic Programming",
  "Backtracking",
];

type P = [title: string, difficulty: "easy" | "medium" | "hard", pattern: string, keyIdea?: string];

const PROBLEMS: P[] = [
  ["Two Sum", "easy", "Arrays & Hashing", "Store complements in a map as you go."],
  ["Contains Duplicate", "easy", "Arrays & Hashing"],
  ["Valid Anagram", "easy", "Arrays & Hashing"],
  ["Group Anagrams", "medium", "Arrays & Hashing", "Sorted string (or letter counts) as the key."],
  ["Top K Frequent Elements", "medium", "Heaps", "Bucket sort by frequency beats the heap."],
  ["Product of Array Except Self", "medium", "Arrays & Hashing", "Prefix pass, then suffix pass."],
  [
    "Longest Consecutive Sequence",
    "medium",
    "Arrays & Hashing",
    "Only start counting at a run's first number.",
  ],
  ["Valid Palindrome", "easy", "Two Pointers"],
  ["3Sum", "medium", "Two Pointers", "Sort, fix one, two-pointer the rest; skip duplicates."],
  ["Container With Most Water", "medium", "Two Pointers", "Move the shorter wall inwards."],
  ["Trapping Rain Water", "hard", "Two Pointers"],
  ["Best Time to Buy and Sell Stock", "easy", "Sliding Window"],
  [
    "Longest Substring Without Repeating Characters",
    "medium",
    "Sliding Window",
    "Shrink from the left while the window has a repeat.",
  ],
  ["Longest Repeating Character Replacement", "medium", "Sliding Window"],
  ["Permutation in String", "medium", "Sliding Window"],
  ["Minimum Window Substring", "hard", "Sliding Window"],
  ["Sliding Window Maximum", "hard", "Sliding Window"],
  ["Binary Search", "easy", "Binary Search"],
  ["Search a 2D Matrix", "medium", "Binary Search"],
  ["Koko Eating Bananas", "medium", "Binary Search", "Binary search the answer, not the array."],
  ["Find Minimum in Rotated Sorted Array", "medium", "Binary Search"],
  ["Search in Rotated Sorted Array", "medium", "Binary Search"],
  ["Time Based Key-Value Store", "medium", "Binary Search"],
  ["Median of Two Sorted Arrays", "hard", "Binary Search"],
  ["Reverse Linked List", "easy", "Linked Lists"],
  ["Merge Two Sorted Lists", "easy", "Linked Lists"],
  ["Reorder List", "medium", "Linked Lists"],
  ["Remove Nth Node From End of List", "medium", "Linked Lists"],
  ["Copy List with Random Pointer", "medium", "Linked Lists"],
  ["LRU Cache", "medium", "Linked Lists", "Hash map plus a doubly linked list."],
  ["Merge k Sorted Lists", "hard", "Heaps"],
  ["Invert Binary Tree", "easy", "Trees"],
  ["Maximum Depth of Binary Tree", "easy", "Trees"],
  ["Diameter of Binary Tree", "easy", "Trees"],
  ["Balanced Binary Tree", "easy", "Trees"],
  ["Subtree of Another Tree", "easy", "Trees"],
  ["Lowest Common Ancestor of a BST", "medium", "Trees"],
  ["Binary Tree Level Order Traversal", "medium", "Trees"],
  ["Binary Tree Right Side View", "medium", "Trees"],
  ["Validate Binary Search Tree", "medium", "Trees"],
  ["Kth Smallest Element in a BST", "medium", "Trees"],
  ["Construct Binary Tree from Preorder and Inorder", "medium", "Trees"],
  ["Binary Tree Maximum Path Sum", "hard", "Trees"],
  ["Serialize and Deserialize Binary Tree", "hard", "Trees"],
  ["Kth Largest Element in a Stream", "easy", "Heaps"],
  ["Last Stone Weight", "easy", "Heaps"],
  ["K Closest Points to Origin", "medium", "Heaps"],
  ["Task Scheduler", "medium", "Heaps"],
  ["Find Median from Data Stream", "hard", "Heaps", "Two heaps, balanced to within one."],
  ["Number of Islands", "medium", "Graphs", "Flood-fill each unvisited land cell."],
  ["Clone Graph", "medium", "Graphs"],
  ["Max Area of Island", "medium", "Graphs"],
  ["Pacific Atlantic Water Flow", "medium", "Graphs"],
  ["Surrounded Regions", "medium", "Graphs"],
  ["Rotting Oranges", "medium", "Graphs", "Multi-source BFS, one level per minute."],
  ["Walls and Gates", "medium", "Graphs"],
  ["Redundant Connection", "medium", "Graphs"],
  ["Word Ladder", "hard", "Graphs"],
  ["Course Schedule", "medium", "Topological Sort"],
  [
    "Course Schedule II",
    "medium",
    "Topological Sort",
    "Kahn's algorithm: peel off in-degree zero.",
  ],
  ["Alien Dictionary", "hard", "Topological Sort"],
  ["Network Delay Time", "medium", "Graphs"],
  ["Cheapest Flights Within K Stops", "medium", "Graphs"],
  ["Insert Interval", "medium", "Intervals"],
  ["Merge Intervals", "medium", "Intervals", "Sort by start, extend or push."],
  ["Non-overlapping Intervals", "medium", "Intervals"],
  ["Meeting Rooms II", "medium", "Intervals"],
  ["Minimum Interval to Include Each Query", "hard", "Intervals"],
  ["Climbing Stairs", "easy", "Dynamic Programming"],
  ["Min Cost Climbing Stairs", "easy", "Dynamic Programming"],
  ["House Robber", "medium", "Dynamic Programming"],
  ["House Robber II", "medium", "Dynamic Programming"],
  ["Longest Palindromic Substring", "medium", "Dynamic Programming"],
  ["Palindromic Substrings", "medium", "Dynamic Programming"],
  ["Decode Ways", "medium", "Dynamic Programming"],
  ["Coin Change", "medium", "Dynamic Programming", "dp[a] = min over coins of dp[a - c] + 1."],
  ["Maximum Product Subarray", "medium", "Dynamic Programming"],
  ["Word Break", "medium", "Dynamic Programming"],
  ["Longest Increasing Subsequence", "medium", "Dynamic Programming"],
  ["Partition Equal Subset Sum", "medium", "Dynamic Programming"],
  ["Unique Paths", "medium", "Dynamic Programming"],
  ["Longest Common Subsequence", "medium", "Dynamic Programming"],
  ["Edit Distance", "hard", "Dynamic Programming"],
  ["Burst Balloons", "hard", "Dynamic Programming"],
  ["Subsets", "medium", "Backtracking"],
  ["Combination Sum", "medium", "Backtracking"],
  ["Permutations", "medium", "Backtracking"],
  ["Subsets II", "medium", "Backtracking"],
  ["Word Search", "medium", "Backtracking"],
  ["Palindrome Partitioning", "medium", "Backtracking"],
  ["Letter Combinations of a Phone Number", "medium", "Backtracking"],
  ["N-Queens", "hard", "Backtracking"],
  ["Daily Temperatures", "medium", "Arrays & Hashing"],
  ["Car Fleet", "medium", "Arrays & Hashing"],
  ["Largest Rectangle in Histogram", "hard", "Arrays & Hashing"],
];

/**
 * Problems already started: [problem, days ago it was first tried, first result, minutes].
 * Each one is then revised on the default ladder (3, 7, 14, 30 days) with clean solves for
 * as long as the next review falls before today, so the queue looks like six weeks of
 * keeping up: a handful due today, one or two a day or two late, the rest ahead.
 */
const STARTED: [string, number, "clean" | "hints" | "failed", number][] = [
  ["Two Sum", 30, "clean", 12],
  ["Contains Duplicate", 26, "clean", 7],
  ["Valid Anagram", 24, "clean", 9], // due today
  ["Group Anagrams", 22, "hints", 28],
  ["Best Time to Buy and Sell Stock", 20, "clean", 11],
  ["Longest Substring Without Repeating Characters", 12, "hints", 34],
  ["Binary Search", 18, "clean", 8],
  ["Reverse Linked List", 16, "clean", 10],
  ["Number of Islands", 11, "clean", 22], // a day late
  ["Course Schedule II", 10, "hints", 38],
  ["Top K Frequent Elements", 10, "clean", 18], // due today
  ["Koko Eating Bananas", 6, "failed", 45],
  ["Rotting Oranges", 4, "clean", 24], // a day late
  ["Merge Intervals", 3, "clean", 18], // due today
  ["Coin Change", 5, "hints", 33],
  ["Clone Graph", 1, "clean", 23],
];

const LADDER = [3, 7, 14, 30];
const FIRST_INTERVAL = { clean: LADDER[0], hints: 2, failed: 1 };

/** Every attempt to log, oldest first: the first try, then clean revisions on schedule. */
function attemptHistory() {
  const all: {
    problem: string;
    ago: number;
    result: "clean" | "hints" | "failed";
    minutes: number;
  }[] = [];
  for (const [problem, firstAgo, result, minutes] of STARTED) {
    all.push({ problem, ago: firstAgo, result, minutes });
    let ago = firstAgo - FIRST_INTERVAL[result];
    let step = result === "clean" ? 1 : 0;
    while (ago > 0) {
      all.push({ problem, ago, result: "clean", minutes: Math.max(6, Math.round(minutes * 0.6)) });
      ago -= LADDER[Math.min(step, LADDER.length - 1)];
      step++;
    }
  }
  return all.sort((a, b) => b.ago - a.ago);
}

async function seed() {
  for (const suffix of ["", "-wal", "-shm"]) {
    if (existsSync(DEMO_DB + suffix)) rmSync(DEMO_DB + suffix);
  }
  const db = (await openDb(DEMO_DB, "sqlite")) as Db;
  const s = schema as unknown as typeof import("../../src/db/schema/pg");

  const userId = randomUUID();
  await db.insert(s.users).values({ id: userId, name: "Sam Rivera", email: "sam@example.com" });
  await db.insert(s.sessions).values({
    sessionToken: DEMO_SESSION_TOKEN,
    userId,
    expires: new Date(Date.now() + 7 * 86_400_000),
  });
  await db.insert(s.apiTokens).values({
    userId,
    name: "demo cli",
    prefix: DEMO_CLI_TOKEN.slice(0, 12),
    hash: hashSecret(DEMO_CLI_TOKEN),
    access: "write",
    expiresAt: new Date(Date.now() + TOKEN_TTL_DAYS * 86_400_000),
  });
  // Onboarding, Sunday first: evenings on weekdays, Fridays and Saturdays off, a long Sunday.
  await db.insert(s.userSettings).values({
    userId,
    ...withDefaultTunables({
      timeZone: "UTC",
      targetDate: day(54),
      minutesByWeekday: [240, 90, 120, 60, 120, 0, 0],
      dailyNewProblemGoal: 2,
    }),
  });

  const ctx = createContext(db, { userId, tokenId: "demo-seed", access: "write" });
  async function run(name: OperationName, input: unknown) {
    const parsed = findOperation(name)!.input.parse(input);
    const handler = HANDLERS[name] as unknown as (c: typeof ctx, i: unknown) => Promise<unknown>;
    return handler(ctx, parsed);
  }

  for (const name of PATTERNS) await run("patterns.add", { name });
  for (const [title, difficulty, pattern, keyIdea] of PROBLEMS) {
    await run("problems.add", { title, difficulty, patterns: [pattern], keyIdea });
  }
  for (const { problem, ago, result, minutes } of attemptHistory()) {
    await run("attempts.log", { problem, result, minutes, date: day(-ago) });
  }
  await run("patterns.status", { pattern: "Arrays & Hashing", status: "comfortable" });
  await run("patterns.status", { pattern: "Sliding Window", status: "comfortable" });
  await run("patterns.status", { pattern: "Graphs", status: "studying" });
  await run("patterns.status", { pattern: "Topological Sort", status: "studying" });

  // System design.
  const concepts: [string, number, string][] = [
    ["Rate limiting", 2, "Reliability"],
    ["Consistent hashing", 3, "Storage"],
    ["Caching strategies", 4, "Performance"],
    ["Message queues", 3, "Messaging"],
    ["Database sharding", 2, "Storage"],
    ["Leader election", 1, "Distributed systems"],
  ];
  for (const [name, confidence, category] of concepts) {
    await run("concepts.add", { name, confidence, category });
  }
  await run("concepts.review", { concept: "Caching strategies", confidence: 4, date: day(-9) });
  await run("concepts.review", { concept: "Consistent hashing", confidence: 3, date: day(-4) });
  await run("practice.log", {
    question: "Design a URL shortener",
    rating: 4,
    date: day(-12),
    missed: "Analytics pipeline; custom aliases",
  });
  await run("practice.log", {
    question: "Design a rate limiter",
    rating: 2,
    date: day(-5),
    missed: "Sliding-window counters across regions",
  });

  // The job search.
  const apps: [string, string, string, string, number, number | null, string?][] = [
    // company, role, stage, source, applied days ago, follow-up offset, notes
    ["Northwind", "Backend Engineer", "applied", "job_board", 9, -2],
    ["Helix", "Platform Engineer", "applied", "cold_outreach", 2, 5],
    ["Lumen", "Software Engineer II", "applied", "job_board", 4, 3],
    ["Arbor", "Infrastructure Engineer", "wishlist", "other", 0, null],
    ["Vantage", "Senior SWE", "recruiter_screen", "referral", 12, 4],
    ["Corvid", "Backend Engineer", "technical_screen", "recruiter_inbound", 16, 2],
    ["Ramp", "Senior SWE, Payments", "onsite", "referral", 24, null],
    ["Kestrel", "Staff Engineer", "offer", "referral", 33, null],
    ["Quarry", "Software Engineer", "rejected", "job_board", 28, null],
  ];
  for (const [company, role, stage, source, ago, followUp] of apps) {
    await run("applications.add", {
      company,
      role,
      stage,
      source,
      ...(stage === "wishlist" ? {} : { applied: day(-ago) }),
      ...(followUp === null ? {} : { followUp: day(followUp) }),
      companyTier: company === "Ramp" || company === "Kestrel" ? 1 : 2,
    });
  }
  await run("contacts.add", {
    name: "Priya Shah",
    company: "Northwind",
    relationship: "recruiter",
  }).catch(() => undefined);
  await run("interviews.add", {
    application: "Ramp",
    round: "dsa",
    date: nextWeekday(4, 2),
    time: "14:00",
    minutes: 60,
    patterns: ["Graphs", "Heaps"],
  });
  await run("interviews.add", {
    application: "Vantage",
    round: "other",
    date: nextWeekday(1, 1),
    time: "11:00",
    minutes: 30,
  });
  await run("interviews.add", {
    application: "Corvid",
    round: "system_design",
    date: day(8),
    time: "16:30",
    minutes: 60,
  });
  await run("offers.add", {
    application: "Kestrel",
    currency: "USD",
    base: 212000,
    bonus: 20000,
    equity: 360000,
    vestingYears: 4,
    deadline: day(10),
  });
  await run("stories.add", {
    title: "Cut p99 checkout latency in half",
    situation: "Checkout p99 had crept past 2s during peak.",
    action: "Profiled, moved fraud checks off the hot path, added a read-through cache.",
    result: "p99 down to 900ms; conversion up 1.8%.",
    tags: ["impact", "performance"],
  });
  await run("stories.add", {
    title: "Disagreed with a migration plan",
    tags: ["conflict", "communication"],
  });

  // Twelve days of streak: a finished plan task on each of the last 12 days.
  for (let ago = 12; ago >= 1; ago--) {
    const planId = randomUUID();
    await db.insert(s.dailyPlans).values({
      id: planId,
      userId,
      date: day(-ago),
      budgetMinutes: 120,
      generatedAt: new Date(),
    });
    await db.insert(s.dailyPlanItems).values({
      id: randomUUID(),
      userId,
      planId,
      kind: "revision",
      title: "Revision",
      detail: "",
      suggestions: [],
      estMinutes: 20,
      priority: 1,
      sortOrder: 0,
      status: "done",
      completedAt: new Date(),
      actualMinutes: 20,
    });
  }

  // Today's plan, with the two revisions at the top already done.
  const plan = (await run("plan.show", {})) as { items: { id: string; kind: string }[] };
  const revisions = plan.items.filter((t) => t.kind === "revision").slice(0, 2);
  for (const t of revisions) await run("plan.done", { task: t.id, minutes: 15 });

  await closeDb(db);
  console.log(`Seeded ${DEMO_DB}: session ${DEMO_SESSION_TOKEN}, CLI token ${DEMO_CLI_TOKEN}`);
}

seed().catch((error) => {
  console.error(error);
  process.exit(1);
});
