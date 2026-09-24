"use server";

import { revalidatePath } from "next/cache";
import { runAs } from "@/api/server/run";
import { fromOperation } from "@/lib/action-result";
import type { ActionState } from "@/lib/forms";
import { practiceFromForm } from "@/lib/sd-form";
import { requireUserId } from "@/lib/session";

function done(state: ActionState) {
  if (state?.ok) revalidatePath("/", "layout");
  return state;
}

function fields(fd: FormData) {
  const p = practiceFromForm(fd);
  return {
    question: p.problemName,
    rating: p.selfRating,
    date: p.date,
    missed: p.missed ?? "",
    notes: p.notes ?? "",
  };
}

export async function createPracticeAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  const userId = await requireUserId();
  return done(await fromOperation(() => runAs(userId, "practice.log", fields(fd)), "Logged."));
}

export async function updatePracticeAction(
  id: string,
  _p: ActionState,
  fd: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  return done(
    await fromOperation(
      () => runAs(userId, "practice.update", { entry: id, ...fields(fd) }),
      "Saved.",
    ),
  );
}

export async function deletePracticeAction(id: string): Promise<ActionState> {
  const userId = await requireUserId();
  return done(await fromOperation(() => runAs(userId, "practice.delete", { entry: id })));
}
