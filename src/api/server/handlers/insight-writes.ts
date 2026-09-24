import "server-only";
import { userSettingsSchema } from "@/core/settings";
import { BackupError, exportUserData, restoreUserData } from "@/db/backup";
import { getPlan, regeneratePlan, setPlanItemStatus } from "@/db/repos/plans";
import { getReflection, saveReflection } from "@/db/repos/weekly-reviews";
import { saveSettings } from "@/db/repos/settings";
import { weekStart } from "@/core/stats";
import { plannerExtras } from "@/lib/planner-extras";
import type { OpContext } from "../context";
import { ApiError } from "../errors";
import { pickOne } from "../resolve";
import type { HandlerMap } from "./types";

type Names =
  | "plan.done"
  | "plan.skip"
  | "plan.reopen"
  | "plan.regenerate"
  | "weekly.reflect"
  | "settings.set"
  | "backup.export"
  | "backup.import";

/** A task in today's plan by id or title; other ids are still checked for ownership. */
async function taskId(ctx: OpContext, q: string) {
  const plan = await getPlan(ctx.db, ctx.userId, await ctx.today());
  try {
    return pickOne(plan?.items ?? [], q, "task in today's plan", {
      id: (i) => i.id,
      names: (i) => [i.title],
      describe: (i) => ({ title: i.title, kind: i.kind, status: i.status }),
    }).id;
  } catch (error) {
    if (error instanceof ApiError && error.code === "not_found") return q.trim();
    throw error;
  }
}

export const insightWriteHandlers = {
  "plan.done": async (ctx, input) => {
    const item = await setPlanItemStatus(
      ctx.db,
      ctx.userId,
      await taskId(ctx, input.task),
      "done",
      input.minutes ?? null,
    );
    return { message: `Done: ${item.title}.`, id: item.id };
  },

  "plan.skip": async (ctx, input) => {
    const item = await setPlanItemStatus(
      ctx.db,
      ctx.userId,
      await taskId(ctx, input.task),
      "skipped",
    );
    return { message: `Skipped: ${item.title}.`, id: item.id };
  },

  "plan.reopen": async (ctx, input) => {
    const item = await setPlanItemStatus(
      ctx.db,
      ctx.userId,
      await taskId(ctx, input.task),
      "pending",
    );
    return { message: `Back to pending: ${item.title}.`, id: item.id };
  },

  "plan.regenerate": async (ctx, input) => {
    const plan = await regeneratePlan(ctx.db, ctx.userId, await ctx.settings(), await ctx.today(), {
      budgetMinutes: input.budget,
      extras: await plannerExtras(ctx.db, ctx.userId),
    });
    return { message: "Plan regenerated.", id: plan.id, tasks: plan.items.length };
  },

  "weekly.reflect": async (ctx, input) => {
    const week = weekStart(input.week ? await ctx.date(input.week, "week") : await ctx.today());
    const existing = await getReflection(ctx.db, ctx.userId, week);
    await saveReflection(ctx.db, ctx.userId, week, {
      wentWell: input.wentWell ?? existing?.wentWell ?? "",
      toImprove: input.toImprove ?? existing?.toImprove ?? "",
      nextWeekFocus: input.nextWeekFocus ?? existing?.nextWeekFocus ?? "",
    });
    return { message: `Saved the reflection for the week of ${week}.` };
  },

  "settings.set": async (ctx, input) => {
    const current = await ctx.settings();
    const { targetDate, masteredMaintenanceDays, taskDurations, ...rest } = input;
    const next = userSettingsSchema.parse({
      ...current,
      ...Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined)),
      ...(targetDate === undefined
        ? {}
        : {
            targetDate: targetDate.trim() === "" ? null : await ctx.date(targetDate, "targetDate"),
          }),
      ...(masteredMaintenanceDays === undefined
        ? {}
        : {
            masteredMaintenanceDays: masteredMaintenanceDays === 0 ? null : masteredMaintenanceDays,
          }),
      ...(taskDurations === undefined
        ? {}
        : { taskDurations: { ...current.taskDurations, ...taskDurations } }),
    });
    const settings = await saveSettings(ctx.db, ctx.userId, next);
    return { message: "Settings saved.", settings };
  },

  "backup.export": (ctx) => exportUserData(ctx.db, ctx.userId, ctx.now),

  "backup.import": async (ctx, input) => {
    let raw: unknown;
    try {
      raw = JSON.parse(input.backup);
    } catch {
      throw new ApiError("invalid_input", "That backup isn't valid JSON");
    }
    try {
      const restored = await restoreUserData(ctx.db, ctx.userId, raw);
      const total = Object.values(restored).reduce((a, b) => a + b, 0);
      return { message: `Restored ${total} records.`, restored };
    } catch (error) {
      if (error instanceof BackupError) throw new ApiError("invalid_input", error.message);
      throw error;
    }
  },
} satisfies HandlerMap<Names>;
