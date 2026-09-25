"use server";

import { revalidatePath } from "next/cache";
import { runAs } from "@/api/server/run";
import type { PlanItemStatus } from "@/db/repos/plans";
import { fromOperation } from "@/lib/action-result";
import type { ActionState } from "@/lib/forms";
import { requireUserId } from "@/lib/session";

function done(state: ActionState) {
  if (state?.ok) revalidatePath("/", "layout");
  return state;
}

export async function setTaskStatusAction(
  itemId: string,
  status: PlanItemStatus,
  actualMinutes: number | null = null,
): Promise<ActionState> {
  const userId = await requireUserId();
  return done(
    await fromOperation(
      () =>
        status === "done"
          ? runAs(userId, "plan.done", {
              task: itemId,
              ...(actualMinutes === null ? {} : { minutes: actualMinutes }),
            })
          : runAs(userId, status === "skipped" ? "plan.skip" : "plan.reopen", { task: itemId }),
      "",
    ),
  );
}

/** Rebuilds today's pending tasks, optionally with a different time budget (minutes). */
export async function regeneratePlanAction(budgetMinutes?: number): Promise<ActionState> {
  const userId = await requireUserId();
  return done(
    await fromOperation(() =>
      runAs(
        userId,
        "plan.regenerate",
        budgetMinutes === undefined ? {} : { budget: budgetMinutes },
      ),
    ),
  );
}
