"use server";

import { revalidatePath } from "next/cache";
import { runAs } from "@/api/server/run";
import { fromOperation } from "@/lib/action-result";
import { text, type ActionState } from "@/lib/forms";
import { requireUserId } from "@/lib/session";

export async function saveReflectionAction(
  week: string,
  _p: ActionState,
  fd: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  const state = await fromOperation(
    () =>
      runAs(userId, "weekly.reflect", {
        week,
        wentWell: text(fd, "wentWell"),
        toImprove: text(fd, "toImprove"),
        nextWeekFocus: text(fd, "nextWeekFocus"),
      }),
    "Saved.",
  );
  if (state?.ok) revalidatePath("/weekly-review");
  return state;
}
