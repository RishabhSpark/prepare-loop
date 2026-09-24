"use server";

import { revalidatePath } from "next/cache";
import { runAs } from "@/api/server/run";
import { fromOperation } from "@/lib/action-result";
import { attemptFromForm } from "@/lib/attempt-form";
import type { ActionState } from "@/lib/forms";
import { requireUserId } from "@/lib/session";

function refresh() {
  revalidatePath("/", "layout");
}

function fields(formData: FormData) {
  const a = attemptFromForm(formData);
  return {
    result: a.result,
    date: a.date,
    notes: a.notes ?? "",
    ...(a.minutes === null || a.minutes === undefined ? {} : { minutes: a.minutes }),
  };
}

export async function logAttemptAction(
  problemId: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  const state = await fromOperation(() =>
    runAs(userId, "attempts.log", { problem: problemId, ...fields(formData) }),
  );
  if (state?.ok) refresh();
  return state;
}

export async function updateAttemptAction(
  attemptId: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  const state = await fromOperation(() =>
    runAs(userId, "attempts.update", { attempt: attemptId, ...fields(formData) }),
  );
  if (state?.ok) refresh();
  return state;
}

export async function deleteAttemptAction(attemptId: string): Promise<ActionState> {
  const userId = await requireUserId();
  const state = await fromOperation(() => runAs(userId, "attempts.delete", { attempt: attemptId }));
  if (state?.ok) refresh();
  return state;
}

export async function unmasterAction(problemId: string): Promise<ActionState> {
  const userId = await requireUserId();
  const state = await fromOperation(
    () => runAs(userId, "problems.unmaster", { problem: problemId }),
    "Back in the revision queue.",
  );
  if (state?.ok) refresh();
  return state;
}
