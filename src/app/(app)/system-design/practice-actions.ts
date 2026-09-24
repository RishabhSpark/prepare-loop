"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/db/client";
import { createPractice, deletePractice, updatePractice } from "@/db/repos/sd-practices";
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
  const db = getDb();
  const { today } = loadUserContext(db, userId);
  return done(
    toActionState(() => createPractice(db, userId, practiceFromForm(fd), today), "Logged."),
  );
}

export async function updatePracticeAction(
  id: string,
  _p: ActionState,
  fd: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  const db = getDb();
  const { today } = loadUserContext(db, userId);
  return done(
    toActionState(() => updatePractice(db, userId, id, practiceFromForm(fd), today), "Saved."),
  );
}

export async function deletePracticeAction(id: string): Promise<ActionState> {
  const userId = await requireUserId();
  return done(toActionState(() => deletePractice(getDb(), userId, id)));
}
