"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/db/client";
import {
  createPattern,
  deletePattern,
  movePattern,
  renamePattern,
  setPatternStudyStatus,
} from "@/db/repos/patterns";
import type { PatternStudyStatus } from "@/db/schema";
import { toActionState } from "@/lib/action-result";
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
  return done(toActionState(() => createPattern(getDb(), userId, str(formData, "name"))));
}

export async function renamePatternAction(id: string, name: string): Promise<ActionState> {
  const userId = await requireUserId();
  return done(toActionState(() => renamePattern(getDb(), userId, id, name)));
}

export async function setPatternStudyStatusAction(
  id: string,
  status: PatternStudyStatus,
): Promise<ActionState> {
  const userId = await requireUserId();
  return done(toActionState(() => setPatternStudyStatus(getDb(), userId, id, status)));
}

export async function movePatternAction(id: string, delta: number): Promise<ActionState> {
  const userId = await requireUserId();
  return done(toActionState(() => movePattern(getDb(), userId, id, delta)));
}

export async function deletePatternAction(id: string): Promise<ActionState> {
  const userId = await requireUserId();
  return done(toActionState(() => deletePattern(getDb(), userId, id)));
}
