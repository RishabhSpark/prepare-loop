import { z } from "zod";
import type { UserSettings } from "@/core/settings";
import type { PlanWithItems } from "@/db/repos/plans";
import type { dashboardStats, weekReview } from "@/lib/insights";
import { dateInput, defineOperation } from "./define";

export type SearchHit = { type: string; id: string; title: string; detail: string };

export const stats = defineOperation<Awaited<ReturnType<typeof dashboardStats>>>()({
  name: "stats",
  summary: "Streak, problem counts, weekly progress, pattern strength, time and application funnel",
  access: "read",
  input: z.strictObject({}),
  cli: { command: ["stats"] },
});

export const weekly = defineOperation<Awaited<ReturnType<typeof weekReview>>>()({
  name: "weekly.show",
  summary: "A week's review: what you did, planned vs actual time, and your reflection",
  access: "read",
  input: z.strictObject({
    week: dateInput().optional().describe("Any day in the week (default: this week)"),
  }),
  cli: { command: ["weekly"], examples: ["prepareloop weekly", "prepareloop weekly --week -1w"] },
});

export const showPlan = defineOperation<PlanWithItems | null>()({
  name: "plan.show",
  summary: "The plan for a day (today's is created if needed; other days only if one exists)",
  access: "read",
  input: z.strictObject({ date: dateInput().optional().describe("Which day (default: today)") }),
  cli: { command: ["plan", "show"], positional: ["date"] },
});

export const showSettings = defineOperation<UserSettings>()({
  name: "settings.show",
  summary: "Your settings: time zone, target date, hours per day, goals and scheduling",
  access: "read",
  input: z.strictObject({}),
  cli: { command: ["settings", "show"] },
});

export const search = defineOperation<SearchHit[]>()({
  name: "search",
  summary:
    "Find anything by name: problems, patterns, concepts, applications, companies, contacts, interviews, stories, lists",
  access: "read",
  input: z.strictObject({ text: z.string().trim().min(1).describe("What to look for") }),
  cli: { command: ["search"], positional: ["text"], examples: ["prepareloop search stripe"] },
});
