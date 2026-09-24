"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import { createProblem, deleteProblem, updateProblem } from "@/db/repos/problems";
import { toActionState } from "@/lib/action-result";
import type { ActionState } from "@/lib/forms";
import { problemFromForm } from "@/lib/problem-form";
import { requireUserId } from "@/lib/session";

function refresh() {
  revalidatePath("/dsa", "layout");
  revalidatePath("/settings");
}

export async function createProblemAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  const state = toActionState(
    () => createProblem(getDb(), userId, problemFromForm(formData)),
    "Added to your backlog.",
  );
  if (state?.ok) refresh();
  return state;
}

export async function updateProblemAction(
  id: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  const state = toActionState(
    () => updateProblem(getDb(), userId, id, problemFromForm(formData)),
    "Saved.",
  );
  if (state?.ok) refresh();
  return state;
}

export async function deleteProblemAction(id: string): Promise<ActionState> {
  const userId = await requireUserId();
  const state = toActionState(() => deleteProblem(getDb(), userId, id));
  if (state?.error) return state;
  refresh();
  redirect("/dsa");
}
