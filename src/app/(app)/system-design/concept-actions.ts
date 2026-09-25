"use server";

import { revalidatePath } from "next/cache";
import { runAs } from "@/api/server/run";
import { fromOperation } from "@/lib/action-result";
import type { ActionState } from "@/lib/forms";
import { conceptFromForm } from "@/lib/sd-form";
import { requireUserId } from "@/lib/session";

function done(state: ActionState) {
  if (state?.ok) revalidatePath("/", "layout");
  return state;
}

function fields(fd: FormData) {
  const c = conceptFromForm(fd);
  return {
    name: c.name,
    confidence: c.confidence,
    category: c.category ?? "",
    notes: c.notes ?? "",
    links: (c.resourceLinks ?? []).map((l) => l.trim()).filter(Boolean),
  };
}

export async function createConceptAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  const userId = await requireUserId();
  return done(
    await fromOperation(() => runAs(userId, "concepts.add", fields(fd)), "Concept added."),
  );
}

export async function updateConceptAction(
  id: string,
  _p: ActionState,
  fd: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  return done(
    await fromOperation(
      () => runAs(userId, "concepts.update", { concept: id, ...fields(fd) }),
      "Saved.",
    ),
  );
}

export async function deleteConceptAction(id: string): Promise<ActionState> {
  const userId = await requireUserId();
  return done(await fromOperation(() => runAs(userId, "concepts.delete", { concept: id })));
}

export async function reviewConceptAction(id: string, confidence: number): Promise<ActionState> {
  const userId = await requireUserId();
  return done(
    await fromOperation(
      () => runAs(userId, "concepts.review", { concept: id, confidence }),
      "Marked reviewed.",
    ),
  );
}
