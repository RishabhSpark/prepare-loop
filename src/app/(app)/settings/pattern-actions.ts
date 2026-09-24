"use server";

import { revalidatePath } from "next/cache";
import { runAs } from "@/api/server/run";
import type { PatternStudyStatus } from "@/core/domain";
import { fromOperation } from "@/lib/action-result";
import { str, type ActionState } from "@/lib/forms";
import { requireUserId } from "@/lib/session";

function done(state: ActionState): ActionState {
  if (state?.ok) {
    revalidatePath("/settings");
    revalidatePath("/dsa");
  }
  return state;
}

export async function createPatternAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  return done(
    await fromOperation(() => runAs(userId, "patterns.add", { name: str(formData, "name") })),
  );
}

export async function renamePatternAction(id: string, name: string): Promise<ActionState> {
  const userId = await requireUserId();
  return done(await fromOperation(() => runAs(userId, "patterns.rename", { pattern: id, name })));
}

export async function setPatternStudyStatusAction(
  id: string,
  status: PatternStudyStatus,
): Promise<ActionState> {
  const userId = await requireUserId();
  return done(await fromOperation(() => runAs(userId, "patterns.status", { pattern: id, status })));
}

export async function movePatternAction(id: string, delta: number): Promise<ActionState> {
  const userId = await requireUserId();
  return done(
    await fromOperation(() => runAs(userId, "patterns.move", { pattern: id, by: delta })),
  );
}

export async function deletePatternAction(id: string): Promise<ActionState> {
  const userId = await requireUserId();
  return done(await fromOperation(() => runAs(userId, "patterns.delete", { pattern: id })));
}
