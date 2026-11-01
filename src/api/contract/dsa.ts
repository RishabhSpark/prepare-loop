import { z } from "zod";
import { DIFFICULTIES, PROBLEM_STATUSES } from "@/core/domain";
import type { Attempt } from "@/db/repos/attempts";
import type { FollowedList, ListDetail, ListSummary } from "@/db/repos/lists";
import type { PatternWithCount } from "@/db/repos/patterns";
import type { DueProblem, ProblemWithPatterns } from "@/db/repos/problems";
import { defineOperation } from "./define";

/** A list as the API shows it: never the owner's user id, just whether it's yours. */
export type ApiList<T extends ListSummary = ListSummary> = Omit<T, "userId"> & {
  mine: boolean;
  builtIn: boolean;
};

const problemRef = z
  .string()
  .min(1)
  .describe("Problem id or title (a unique part of it is enough)");

export const listProblems = defineOperation<ProblemWithPatterns[]>()({
  name: "problems.list",
  summary: "List your problems, optionally filtered",
  access: "read",
  input: z.strictObject({
    status: z.enum(PROBLEM_STATUSES).optional().describe("Only this status"),
    difficulty: z.enum(DIFFICULTIES).optional().describe("Only this difficulty"),
    pattern: z.string().optional().describe("Only problems in this pattern (name or id)"),
    search: z.string().optional().describe("Title contains this text"),
    list: z.string().optional().describe("Only problems from this list (title or id)"),
    due: z.boolean().optional().describe("Only problems due for review today"),
  }),
  cli: {
    command: ["problems", "list"],
    examples: [
      "prepareloop problems list --status revising",
      "prepareloop problems list --pattern 'Two Pointers'",
    ],
  },
});

export const showProblem = defineOperation<{ problem: ProblemWithPatterns; attempts: Attempt[] }>()(
  {
    name: "problems.show",
    summary: "A problem with its schedule and every attempt",
    access: "read",
    input: z.strictObject({ problem: problemRef }),
    cli: {
      command: ["problems", "show"],
      positional: ["problem"],
      examples: ['prepareloop problems show "two sum"'],
    },
  },
);

export const revision = defineOperation<DueProblem[]>()({
  name: "problems.due",
  summary: "The revision queue: problems due today, most urgent first",
  access: "read",
  input: z.strictObject({}),
  cli: { command: ["revision"] },
});

export const listAttempts = defineOperation<Attempt[]>()({
  name: "attempts.list",
  summary: "Every attempt at a problem, newest first",
  access: "read",
  input: z.strictObject({ problem: problemRef }),
  cli: { command: ["attempts", "list"], positional: ["problem"] },
});

export const listPatterns = defineOperation<PatternWithCount[]>()({
  name: "patterns.list",
  summary: "Your patterns in study order, with problem counts",
  access: "read",
  input: z.strictObject({}),
  cli: { command: ["patterns", "list"] },
});

export const browseLists = defineOperation<ApiList[]>()({
  name: "lists.browse",
  summary: "Problem lists you can see: built-in, yours, and others' public lists",
  access: "read",
  input: z.strictObject({
    search: z.string().optional().describe("Title, description or author contains"),
  }),
  cli: { command: ["lists", "browse"] },
});

export const followedLists = defineOperation<ApiList<FollowedList>[]>()({
  name: "lists.following",
  summary: "Lists you follow, with your progress on each",
  access: "read",
  input: z.strictObject({}),
  cli: { command: ["lists", "following"] },
});

export const showList = defineOperation<Omit<ListDetail, "list"> & { list: ApiList }>()({
  name: "lists.show",
  summary: "A list's questions matched to your problems, with progress",
  access: "read",
  input: z.strictObject({ list: z.string().min(1).describe("List id or title") }),
  cli: {
    command: ["lists", "show"],
    positional: ["list"],
    examples: ['prepareloop lists show "Blind 75"'],
  },
});
