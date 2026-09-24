"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/db/client";
import { createConcept, deleteConcept, reviewConcept, updateConcept } from "@/db/repos/sd-concepts";
import { completeMatchingTasks } from "@/db/repos/plans";
import { toActionState } from "@/lib/action-result";
import type { ActionState } from "@/lib/forms";
import { conceptFromForm } from "@/lib/sd-form";
import { requireUserId } from "@/lib/session";
import { loadUserContext } from "@/lib/user-context";

function done(state: ActionState) {
  if (state?.ok) revalidatePath("/", "layout");
  return state;
}

export async function createConceptAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  const userId = await requireUserId();
  return done(
    await toActionState(
      async () => await createConcept(await getDb(), userId, conceptFromForm(fd)),
      "Concept added.",
    ),
  );
}

export async function updateConceptAction(
  id: string,
  _p: ActionState,
  fd: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  return done(
    await toActionState(
      async () => await updateConcept(await getDb(), userId, id, conceptFromForm(fd)),
      "Saved.",
    ),
  );
}

export async function deleteConceptAction(id: string): Promise<ActionState> {
  const userId = await requireUserId();
  return done(await toActionState(async () => await deleteConcept(await getDb(), userId, id)));
}

export async function reviewConceptAction(id: string, confidence: number): Promise<ActionState> {
  const userId = await requireUserId();
  const db = await getDb();
  const { today } = await loadUserContext(db, userId);
  return done(
    await toActionState(async () => {
      await reviewConcept(db, userId, id, { date: today, confidence });
      await completeMatchingTasks(db, userId, today, ["sd_concept_review"], id);
    }, "Marked reviewed."),
  );
}
