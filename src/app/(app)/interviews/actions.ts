"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import {
  addChecklistItem,
  createInterview,
  deleteChecklistItem,
  deleteInterview,
  setChecklistItemDone,
  updateInterview,
} from "@/db/repos/interviews";
import { toActionState } from "@/lib/action-result";
import type { ActionState } from "@/lib/forms";
import { str } from "@/lib/forms";
import { interviewFromForm } from "@/lib/interview-form";
import { requireUserId } from "@/lib/session";

function done(state: ActionState) {
  if (state?.ok) revalidatePath("/", "layout");
  return state;
}

export async function createInterviewAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  const userId = await requireUserId();
  return done(
    toActionState(() => createInterview(getDb(), userId, interviewFromForm(fd)), "Added."),
  );
}

export async function updateInterviewAction(
  id: string,
  _p: ActionState,
  fd: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  return done(
    toActionState(() => updateInterview(getDb(), userId, id, interviewFromForm(fd)), "Saved."),
  );
}

export async function deleteInterviewAction(id: string): Promise<ActionState> {
  const userId = await requireUserId();
  const state = toActionState(() => deleteInterview(getDb(), userId, id));
  if (state?.error) return state;
  revalidatePath("/", "layout");
  redirect("/interviews");
}

export async function addChecklistItemAction(
  interviewId: string,
  _p: ActionState,
  fd: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  return done(toActionState(() => addChecklistItem(getDb(), userId, interviewId, str(fd, "text"))));
}

export async function setChecklistItemDoneAction(
  id: string,
  isDone: boolean,
): Promise<ActionState> {
  const userId = await requireUserId();
  return done(toActionState(() => setChecklistItemDone(getDb(), userId, id, isDone)));
}

export async function deleteChecklistItemAction(id: string): Promise<ActionState> {
  const userId = await requireUserId();
  return done(toActionState(() => deleteChecklistItem(getDb(), userId, id)));
}
