import { z } from "zod";
import {
  ATTEMPT_RESULTS,
  DIFFICULTIES,
  LIST_VISIBILITIES,
  PATTERN_STUDY_STATUSES,
} from "@/core/domain";
import { dateInput, defineOperation, longText } from "./define";

const problemRef = z.string().min(1).describe("Problem id or title");
const listRef = z.string().min(1).describe("List id or title");
const patternRef = z.string().min(1).describe("Pattern id or name");
const patterns = z.array(z.string().min(1)).describe("Pattern names or ids");

export type Written = { message: string; id?: string };

export const addProblem = defineOperation<Written & { id: string }>()({
  name: "problems.add",
  summary: "Add a problem to your backlog",
  access: "write",
  input: z.strictObject({
    title: z.string().min(1).describe("Problem title"),
    difficulty: z.enum(DIFFICULTIES).describe("easy, medium or hard"),
    url: z.string().optional().describe("Link to the problem"),
    patterns: patterns.optional(),
    keyIdea: longText(z.string()).optional().describe("The insight to remember"),
  }),
  cli: {
    command: ["problems", "add"],
    positional: ["title"],
    examples: ['prepareloop problems add "Two Sum" --difficulty easy --patterns "Two Pointers"'],
  },
});

export const updateProblem = defineOperation<Written>()({
  name: "problems.update",
  summary: "Change a problem's title, link, difficulty, patterns or key idea",
  access: "write",
  input: z.strictObject({
    problem: problemRef,
    title: z.string().min(1).optional(),
    difficulty: z.enum(DIFFICULTIES).optional(),
    url: z.string().optional().describe("Link (empty to clear)"),
    patterns: patterns.optional().describe("Replaces the problem's patterns"),
    keyIdea: longText(z.string()).optional(),
  }),
  cli: { command: ["problems", "update"], positional: ["problem"] },
});

export const deleteProblem = defineOperation<Written>()({
  name: "problems.delete",
  summary: "Delete a problem and its attempts",
  access: "destructive",
  input: z.strictObject({ problem: problemRef }),
  cli: { command: ["problems", "delete"], positional: ["problem"] },
});

export const unmasterProblem = defineOperation<Written>()({
  name: "problems.unmaster",
  summary: "Put a mastered problem back into the revision queue",
  access: "write",
  input: z.strictObject({ problem: problemRef }),
  cli: { command: ["problems", "unmaster"], positional: ["problem"] },
});

export const logAttempt = defineOperation<
  Written & { id: string; status: string; nextReviewDate: string | null; tasksCompleted: number }
>()({
  name: "attempts.log",
  summary: "Log an attempt: updates the schedule and ticks off the matching plan task",
  access: "write",
  input: z.strictObject({
    problem: problemRef,
    result: z.enum(ATTEMPT_RESULTS).describe("clean, hints or failed"),
    minutes: z.number().int().min(0).optional().describe("Time taken"),
    date: dateInput().optional().describe("When (default: today)"),
    notes: longText(z.string()).optional(),
  }),
  cli: {
    command: ["attempt"],
    positional: ["problem", "result"],
    examples: ['prepareloop attempt "two sum" clean --minutes 25'],
  },
});

export const updateAttempt = defineOperation<Written>()({
  name: "attempts.update",
  summary: "Correct an attempt (the schedule is recalculated)",
  access: "write",
  input: z.strictObject({
    attempt: z.string().min(1).describe("Attempt id (see attempts list)"),
    result: z.enum(ATTEMPT_RESULTS).optional(),
    minutes: z.number().int().min(0).optional(),
    date: dateInput().optional(),
    notes: longText(z.string()).optional(),
  }),
  cli: { command: ["attempts", "update"], positional: ["attempt"] },
});

export const deleteAttempt = defineOperation<Written>()({
  name: "attempts.delete",
  summary: "Delete an attempt (the schedule is recalculated)",
  access: "destructive",
  input: z.strictObject({ attempt: z.string().min(1).describe("Attempt id") }),
  cli: { command: ["attempts", "delete"], positional: ["attempt"] },
});

export const addPattern = defineOperation<Written & { id: string }>()({
  name: "patterns.add",
  summary: "Add a pattern (at the end of the study order)",
  access: "write",
  input: z.strictObject({ name: z.string().min(1) }),
  cli: { command: ["patterns", "add"], positional: ["name"] },
});

export const renamePattern = defineOperation<Written>()({
  name: "patterns.rename",
  summary: "Rename a pattern",
  access: "write",
  input: z.strictObject({ pattern: patternRef, name: z.string().min(1).describe("New name") }),
  cli: { command: ["patterns", "rename"], positional: ["pattern", "name"] },
});

export const setPatternStatus = defineOperation<Written>()({
  name: "patterns.status",
  summary: "Set how far you are with studying a pattern",
  access: "write",
  input: z.strictObject({ pattern: patternRef, status: z.enum(PATTERN_STUDY_STATUSES) }),
  cli: { command: ["patterns", "status"], positional: ["pattern", "status"] },
});

export const movePattern = defineOperation<Written>()({
  name: "patterns.move",
  summary: "Move a pattern earlier or later in the study order",
  access: "write",
  input: z.strictObject({
    pattern: patternRef,
    by: z.number().int().describe("Places to move: negative is earlier, positive later"),
  }),
  cli: {
    command: ["patterns", "move"],
    positional: ["pattern"],
    examples: ['prepareloop patterns move "Graphs" --by -2'],
  },
});

export const deletePattern = defineOperation<Written>()({
  name: "patterns.delete",
  summary: "Delete a pattern (problems stay, they just lose the tag)",
  access: "destructive",
  input: z.strictObject({ pattern: patternRef }),
  cli: { command: ["patterns", "delete"], positional: ["pattern"] },
});

export const followList = defineOperation<Written & { added: number; alreadyHad: number }>()({
  name: "lists.follow",
  summary: "Follow a list: its questions are added to your backlog and progress is tracked",
  access: "write",
  input: z.strictObject({ list: listRef }),
  cli: {
    command: ["lists", "follow"],
    positional: ["list"],
    examples: ['prepareloop lists follow "Blind 75"'],
  },
});

export const unfollowList = defineOperation<Written>()({
  name: "lists.unfollow",
  summary:
    "Stop following a list (your problems and history are kept, but its unstarted questions leave your daily plan)",
  access: "write",
  input: z.strictObject({ list: listRef }),
  cli: { command: ["lists", "unfollow"], positional: ["list"] },
});

export const createList = defineOperation<Written & { id: string }>()({
  name: "lists.create",
  summary: "Create your own list of questions",
  access: "write",
  input: z.strictObject({
    title: z.string().min(1),
    description: longText(z.string()).optional(),
    visibility: z.enum(LIST_VISIBILITIES).optional().describe("private (default) or public"),
  }),
  cli: { command: ["lists", "create"], positional: ["title"] },
});

export const updateList = defineOperation<Written>()({
  name: "lists.update",
  summary: "Rename, describe or publish one of your lists",
  access: "write",
  input: z.strictObject({
    list: listRef,
    title: z.string().min(1).optional(),
    description: longText(z.string()).optional(),
    visibility: z.enum(LIST_VISIBILITIES).optional(),
  }),
  cli: { command: ["lists", "update"], positional: ["list"] },
});

export const deleteList = defineOperation<Written>()({
  name: "lists.delete",
  summary: "Delete one of your lists",
  access: "destructive",
  input: z.strictObject({ list: listRef }),
  cli: { command: ["lists", "delete"], positional: ["list"] },
});

export const copyList = defineOperation<Written & { id: string }>()({
  name: "lists.copy",
  summary: "Make your own editable copy of a list",
  access: "write",
  input: z.strictObject({ list: listRef }),
  cli: { command: ["lists", "copy"], positional: ["list"] },
});

export const addListQuestion = defineOperation<Written>()({
  name: "lists.add-question",
  summary: "Add a new question to one of your lists",
  access: "write",
  input: z.strictObject({
    list: listRef,
    title: z.string().min(1),
    difficulty: z.enum(DIFFICULTIES),
    url: z.string().optional(),
    topic: z.string().optional(),
  }),
  cli: { command: ["lists", "add-question"], positional: ["list", "title"] },
});

export const addProblemsToList = defineOperation<Written & { added: number; skipped: number }>()({
  name: "lists.add-problems",
  summary: "Add problems from your bank to one of your lists",
  access: "write",
  input: z.strictObject({
    list: listRef,
    problems: z.array(z.string().min(1)).min(1).describe("Problem ids or titles"),
  }),
  cli: { command: ["lists", "add-problems"], positional: ["list", "problems"] },
});

export const addListItemToBank = defineOperation<Written & { problemId: string; added: boolean }>()(
  {
    name: "lists.take-item",
    summary: "Add one question from a list to your backlog",
    access: "write",
    input: z.strictObject({
      item: z.string().min(1).describe("List item id (see lists show --json)"),
    }),
    cli: { command: ["lists", "take-item"], positional: ["item"] },
  },
);

export const removeListItem = defineOperation<Written>()({
  name: "lists.remove-item",
  summary: "Remove a question from one of your lists",
  access: "destructive",
  input: z.strictObject({ item: z.string().min(1).describe("List item id") }),
  cli: { command: ["lists", "remove-item"], positional: ["item"] },
});

export const moveListItem = defineOperation<Written>()({
  name: "lists.move-item",
  summary: "Move a question up or down in one of your lists",
  access: "write",
  input: z.strictObject({
    item: z.string().min(1),
    by: z.number().int().describe("Negative moves up"),
  }),
  cli: { command: ["lists", "move-item"], positional: ["item"] },
});
