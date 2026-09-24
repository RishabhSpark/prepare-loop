"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/db/client";
import { regeneratePlan, setPlanItemStatus, type PlanItemStatus } from "@/db/repos/plans";
import { toActionState } from "@/lib/action-result";
import type { ActionState } from "@/lib/forms";
import { plannerExtras } from "@/lib/planner-extras";
import { requireUserId } from "@/lib/session";
import { loadUserContext } from "@/lib/user-context";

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
    toActionState(() => setPlanItemStatus(getDb(), userId, itemId, status, actualMinutes)),
  );
}

/** Rebuilds today's pending tasks, optionally with a different time budget (minutes). */
export async function regeneratePlanAction(budgetMinutes?: number): Promise<ActionState> {
  const userId = await requireUserId();
  const db = getDb();
  const { settings, today } = loadUserContext(db, userId);
  return done(
    toActionState(
      () =>
        regeneratePlan(db, userId, settings, today, {
          budgetMinutes,
          extras: plannerExtras(db, userId),
        }),
      "Plan regenerated.",
    ),
  );
}
