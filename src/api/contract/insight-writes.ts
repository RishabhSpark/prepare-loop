import { z } from "zod";
import type { UserSettings } from "@/core/settings";
import type { Backup } from "@/db/backup";
import { dateInput, defineOperation, longText } from "./define";
import type { Written } from "./dsa-writes";

const taskRef = z.string().min(1).describe("Plan task id or title (today's plan)");
const days = z.number().int().min(1);

export const taskDone = defineOperation<Written>()({
  name: "plan.done",
  summary: "Mark a task in today's plan done",
  access: "write",
  input: z.strictObject({
    task: taskRef,
    minutes: z.number().int().min(0).optional().describe("Time it actually took"),
  }),
  cli: { command: ["plan", "done"], positional: ["task"] },
});

export const taskSkip = defineOperation<Written>()({
  name: "plan.skip",
  summary: "Skip a task in today's plan",
  access: "write",
  input: z.strictObject({ task: taskRef }),
  cli: { command: ["plan", "skip"], positional: ["task"] },
});

export const taskReopen = defineOperation<Written>()({
  name: "plan.reopen",
  summary: "Put a done or skipped task back to pending",
  access: "write",
  input: z.strictObject({ task: taskRef }),
  cli: { command: ["plan", "reopen"], positional: ["task"] },
});

export const regeneratePlan = defineOperation<Written & { tasks: number }>()({
  name: "plan.regenerate",
  summary: "Rebuild today's pending tasks, optionally for a different amount of time",
  access: "write",
  input: z.strictObject({
    budget: z.number().int().min(0).max(1440).optional().describe("Minutes available today"),
  }),
  cli: { command: ["plan", "regenerate"], examples: ["offerloop plan regenerate --budget 90"] },
});

export const reflect = defineOperation<Written>()({
  name: "weekly.reflect",
  summary: "Write (or update) the weekly reflection",
  access: "write",
  input: z.strictObject({
    week: dateInput().optional().describe("Any day in the week (default: this week)"),
    wentWell: longText(z.string()).optional(),
    toImprove: longText(z.string()).optional(),
    nextWeekFocus: longText(z.string()).optional(),
  }),
  cli: {
    command: ["weekly", "reflect"],
    examples: [
      'offerloop weekly reflect --went-well "Hit every revision" --next-week-focus "Graphs"',
    ],
  },
});

export const setSettings = defineOperation<Written & { settings: UserSettings }>()({
  name: "settings.set",
  summary: "Change settings (only the ones you give)",
  access: "write",
  input: z.strictObject({
    timeZone: z.string().optional().describe("IANA time zone, e.g. Europe/Berlin"),
    targetDate: dateInput().optional().describe("Your target date (empty to clear)"),
    minutesByWeekday: z
      .array(z.coerce.number().int())
      .optional()
      .describe("7 values, Sunday first"),
    dailyNewProblemGoal: z.number().int().min(0).max(50).optional(),
    revisionLadder: z
      .array(z.coerce.number().int())
      .optional()
      .describe("Days between clean revisions"),
    hintsIntervalDays: days.optional(),
    failedIntervalDays: days.optional(),
    masteryCleanStreak: days.optional(),
    masteryMinIntervalDays: days.optional(),
    masteredMaintenanceDays: z
      .number()
      .int()
      .min(0)
      .optional()
      .describe("0 = never resurface mastered problems"),
    interviewPrepWindowDays: days.optional(),
    sdGapDays: days.optional(),
    gmailLookbackDays: days.optional(),
    taskDurations: z
      .record(z.string(), z.number().int())
      .optional()
      .describe('JSON, e.g. {"revision":20}'),
  }),
  cli: {
    command: ["settings", "set"],
    examples: ["offerloop settings set --daily-new-problem-goal 3 --target-date 2026-12-01"],
  },
});

export const exportBackup = defineOperation<Backup>()({
  name: "backup.export",
  summary: "Everything you've entered, as a backup document",
  access: "read",
  input: z.strictObject({}),
  cli: {
    command: ["backup", "export"],
    examples: ["offerloop backup export > offer-loop-backup.json"],
  },
});

export const importBackup = defineOperation<Written & { restored: Record<string, number> }>()({
  name: "backup.import",
  summary: "Replace ALL your data with a backup",
  access: "destructive",
  input: z.strictObject({
    backup: longText(z.string()).describe("The backup JSON (use @file.json)"),
  }),
  cli: {
    command: ["backup", "import"],
    positional: ["backup"],
    examples: ["offerloop backup import @offer-loop-backup.json --yes"],
  },
});
