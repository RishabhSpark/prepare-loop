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

async function scheduleMessage(userId: string, problemId: string) {
  const p = await getProblem(await getDb(), userId, problemId);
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
  const db = await getDb();
  const { settings, today } = await loadUserContext(db, userId);
  const input = attemptFromForm(formData);
  const state = await toActionState(async () => {
    await logAttempt(db, userId, problemId, input, { today, config: settings });
    if (input.date === today) {
      await completeMatchingTasks(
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
  return { ok: true, message: await scheduleMessage(userId, problemId) };
}

export async function updateAttemptAction(
  attemptId: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  const db = await getDb();
  const { settings, today } = await loadUserContext(db, userId);
  const state = await toActionState(
    async () =>
      await updateAttempt(db, userId, attemptId, attemptFromForm(formData), {
        today,
        config: settings,
      }),
    "Attempt updated.",
  );
  if (state?.ok) refresh();
  return state;
}

export async function deleteAttemptAction(attemptId: string): Promise<ActionState> {
  const userId = await requireUserId();
  const db = await getDb();
  const { settings } = await loadUserContext(db, userId);
  const state = await toActionState(
    async () => await deleteAttempt(db, userId, attemptId, { config: settings }),
  );
  if (state?.ok) refresh();
  return state;
}

export async function unmasterAction(problemId: string): Promise<ActionState> {
  const userId = await requireUserId();
  const db = await getDb();
  const { today } = await loadUserContext(db, userId);
  const state = await toActionState(
    async () => await unmasterProblem(db, userId, problemId, today),
    "Back in the revision queue.",
  );
  if (state?.ok) refresh();
  return state;
}
