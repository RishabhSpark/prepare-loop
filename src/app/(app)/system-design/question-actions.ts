"use server";

import { revalidatePath } from "next/cache";
import { runAs } from "@/api/server/run";
import type { Difficulty } from "@/core/domain";
import { fromOperation } from "@/lib/action-result";
import { str, text, type ActionState } from "@/lib/forms";
import { requireUserId } from "@/lib/session";

function done(state: ActionState) {
  if (state?.ok) revalidatePath("/system-design");
  return state;
}

function fields(fd: FormData) {
  return {
    name: str(fd, "name"),
    difficulty: str(fd, "difficulty") as Difficulty,
    category: str(fd, "category"),
    notes: text(fd, "notes"),
  };
}

export async function createQuestionAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  const userId = await requireUserId();
  return done(await fromOperation(() => runAs(userId, "questions.add", fields(fd))));
}

export async function updateQuestionAction(
  id: string,
  _p: ActionState,
  fd: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  return done(
    await fromOperation(() => runAs(userId, "questions.update", { question: id, ...fields(fd) })),
  );
}

export async function deleteQuestionAction(id: string): Promise<ActionState> {
  const userId = await requireUserId();
  return done(await fromOperation(() => runAs(userId, "questions.delete", { question: id })));
}
