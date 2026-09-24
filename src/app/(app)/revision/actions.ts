"use server";

import { revalidatePath } from "next/cache";
import type { AttemptResult } from "@/core/domain";
import { getDb } from "@/db/client";
import { logAttempt } from "@/db/repos/attempts";
import { completeMatchingTasks } from "@/db/repos/plans";
import { getProblem } from "@/db/repos/problems";
import { toActionState } from "@/lib/action-result";
import type { ActionState } from "@/lib/forms";
import { requireUserId } from "@/lib/session";
import { loadUserContext } from "@/lib/user-context";

/** One-click result from the revision queue, dated today. */
export async function quickLogAction(
  problemId: string,
  result: AttemptResult,
  minutes: number | null,
): Promise<ActionState> {
  const userId = await requireUserId();
  const db = await getDb();
  const { settings, today } = await loadUserContext(db, userId);
  const state = await toActionState(async () => {
    await logAttempt(
      db,
      userId,
      problemId,
      { date: today, result, minutes },
      { today, config: settings },
    );
    await completeMatchingTasks(db, userId, today, ["new_problem", "revision"], problemId, minutes);
  });
  if (!state?.ok) return state;
  revalidatePath("/", "layout");
  const p = await getProblem(db, userId, problemId);
  const when = p?.nextReviewDate ? `next review ${p.nextReviewDate}` : "out of the queue";
  return {
    ok: true,
    message: p?.status === "mastered" ? `${p.title}: mastered, ${when}.` : `${p?.title}: ${when}.`,
  };
}
