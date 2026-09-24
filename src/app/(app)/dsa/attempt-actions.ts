"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/db/client";
import { deleteAttempt, logAttempt, unmasterProblem, updateAttempt } from "@/db/repos/attempts";
import { completeMatchingTasks } from "@/db/repos/plans";
import { getProblem } from "@/db/repos/problems";
import { toActionState } from "@/lib/action-result";
import { attemptFromForm } from "@/lib/attempt-form";
import type { ActionState } from "@/lib/forms";
import { requireUserId } from "@/lib/session";
import { loadUserContext } from "@/lib/user-context";

function refresh() {
  revalidatePath("/", "layout");
}

function scheduleMessage(userId: string, problemId: string) {
  const p = getProblem(getDb(), userId, problemId);
  if (!p) return "Logged.";
  if (p.status === "mastered") {
    return p.nextReviewDate
      ? `Mastered — maintenance check on ${p.nextReviewDate}.`
      : "Mastered — it leaves the review queue.";
  }
  return p.nextReviewDate ? `Logged. Next review on ${p.nextReviewDate}.` : "Logged.";
}

export async function logAttemptAction(
  problemId: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  const db = getDb();
  const { settings, today } = loadUserContext(db, userId);
  const input = attemptFromForm(formData);
  const state = toActionState(() => {
    logAttempt(db, userId, problemId, input, { today, config: settings });
    if (input.date === today) {
      completeMatchingTasks(
        db,
        userId,
        today,
        ["new_problem", "revision"],
        problemId,
        input.minutes ?? null,
      );
    }
  });
  if (!state?.ok) return state;
  refresh();
  return { ok: true, message: scheduleMessage(userId, problemId) };
}

export async function updateAttemptAction(
  attemptId: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  const db = getDb();
  const { settings, today } = loadUserContext(db, userId);
  const state = toActionState(
    () =>
      updateAttempt(db, userId, attemptId, attemptFromForm(formData), { today, config: settings }),
    "Attempt updated.",
  );
  if (state?.ok) refresh();
  return state;
}

export async function deleteAttemptAction(attemptId: string): Promise<ActionState> {
  const userId = await requireUserId();
  const db = getDb();
  const { settings } = loadUserContext(db, userId);
  const state = toActionState(() => deleteAttempt(db, userId, attemptId, { config: settings }));
  if (state?.ok) refresh();
  return state;
}

export async function unmasterAction(problemId: string): Promise<ActionState> {
  const userId = await requireUserId();
  const db = getDb();
  const { today } = loadUserContext(db, userId);
  const state = toActionState(
    () => unmasterProblem(db, userId, problemId, today),
    "Back in the revision queue.",
  );
  if (state?.ok) refresh();
  return state;
}
