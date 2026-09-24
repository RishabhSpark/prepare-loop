"use server";

import { revalidatePath } from "next/cache";
import { runAs } from "@/api/server/run";
import type { AttemptResult } from "@/core/domain";
import { fromOperation } from "@/lib/action-result";
import type { ActionState } from "@/lib/forms";
import { requireUserId } from "@/lib/session";

/** One-click result from the revision queue, dated today. */
export async function quickLogAction(
  problemId: string,
  result: AttemptResult,
  minutes: number | null,
): Promise<ActionState> {
  const userId = await requireUserId();
  const state = await fromOperation(() =>
    runAs(userId, "attempts.log", {
      problem: problemId,
      result,
      ...(minutes === null ? {} : { minutes }),
    }),
  );
  if (state?.ok) revalidatePath("/", "layout");
  return state;
}
