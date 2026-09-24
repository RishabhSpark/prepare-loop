"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/db/client";
import { createPractice, deletePractice, updatePractice } from "@/db/repos/sd-practices";
import { completeMatchingTasks } from "@/db/repos/plans";
import { toActionState } from "@/lib/action-result";
import type { ActionState } from "@/lib/forms";
import { practiceFromForm } from "@/lib/sd-form";
import { requireUserId } from "@/lib/session";
import { loadUserContext } from "@/lib/user-context";

function done(state: ActionState) {
  if (state?.ok) revalidatePath("/", "layout");
  return state;
}

export async function createPracticeAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  const userId = await requireUserId();
  const db = await getDb();
  const { today } = await loadUserContext(db, userId);
  return done(
    await toActionState(async () => {
      const practice = await createPractice(db, userId, practiceFromForm(fd), today);
      if (practice.date === today)
        await completeMatchingTasks(db, userId, today, ["sd_practice"], null);
    }, "Logged."),
  );
}

export async function updatePracticeAction(
  id: string,
  _p: ActionState,
  fd: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  const db = await getDb();
  const { today } = await loadUserContext(db, userId);
  return done(
    await toActionState(
      async () => await updatePractice(db, userId, id, practiceFromForm(fd), today),
      "Saved.",
    ),
  );
}

export async function deletePracticeAction(id: string): Promise<ActionState> {
  const userId = await requireUserId();
  return done(await toActionState(async () => await deletePractice(await getDb(), userId, id)));
}
