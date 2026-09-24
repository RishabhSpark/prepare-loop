"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { runAs } from "@/api/server/run";
import { fromOperation } from "@/lib/action-result";
import type { ActionState } from "@/lib/forms";
import { problemFromForm } from "@/lib/problem-form";
import { requireUserId } from "@/lib/session";

function refresh() {
  revalidatePath("/dsa", "layout");
  revalidatePath("/settings");
}

function fields(formData: FormData) {
  const p = problemFromForm(formData);
  return {
    title: p.title,
    url: p.url ?? "",
    difficulty: p.difficulty,
    patterns: p.patternIds ?? [],
    keyIdea: p.keyIdeaNotes ?? "",
  };
}

export async function createProblemAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  const state = await fromOperation(
    () => runAs(userId, "problems.add", fields(formData)),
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
  const state = await fromOperation(
    () => runAs(userId, "problems.update", { problem: id, ...fields(formData) }),
    "Saved.",
  );
  if (state?.ok) refresh();
  return state;
}

export async function deleteProblemAction(id: string): Promise<ActionState> {
  const userId = await requireUserId();
  const state = await fromOperation(() => runAs(userId, "problems.delete", { problem: id }));
  if (state?.error) return state;
  refresh();
  redirect("/dsa");
}
