"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/db/client";
import { saveReflection } from "@/db/repos/weekly-reviews";
import { toActionState } from "@/lib/action-result";
import { text, type ActionState } from "@/lib/forms";
import { requireUserId } from "@/lib/session";

export async function saveReflectionAction(
  week: string,
  _p: ActionState,
  fd: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  const state = await toActionState(
    async () =>
      await saveReflection(await getDb(), userId, week, {
        wentWell: text(fd, "wentWell"),
        toImprove: text(fd, "toImprove"),
        nextWeekFocus: text(fd, "nextWeekFocus"),
      }),
    "Saved.",
  );
  if (state?.ok) revalidatePath("/weekly-review");
  return state;
}
