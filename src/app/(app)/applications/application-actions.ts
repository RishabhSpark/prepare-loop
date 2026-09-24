"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ApplicationStage } from "@/core/domain";
import { nextFollowUp } from "@/core/pipeline";
import { getDb } from "@/db/client";
import {
  createApplication,
  deleteApplication,
  moveApplication,
  setFollowUp,
  updateApplication,
} from "@/db/repos/applications";
import { completeMatchingTasks } from "@/db/repos/plans";
import { toActionState } from "@/lib/action-result";
import { applicationFromForm } from "@/lib/application-form";
import type { ActionState } from "@/lib/forms";
import { requireUserId } from "@/lib/session";
import { loadUserContext } from "@/lib/user-context";

function done(state: ActionState) {
  if (state?.ok) revalidatePath("/", "layout");
  return state;
}

async function context() {
  const userId = await requireUserId();
  const db = await getDb();
  return { userId, db, today: (await loadUserContext(db, userId)).today };
}

export async function createApplicationAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  const { userId, db, today } = await context();
  const { input, newCompany } = applicationFromForm(fd);
  return done(
    await toActionState(
      async () => await createApplication(db, userId, input, today, { newCompany }),
      "Added.",
    ),
  );
}

export async function updateApplicationAction(
  id: string,
  _p: ActionState,
  fd: FormData,
): Promise<ActionState> {
  const { userId, db, today } = await context();
  const { input } = applicationFromForm(fd);
  return done(
    await toActionState(
      async () => await updateApplication(db, userId, id, input, today),
      "Saved.",
    ),
  );
}

export async function moveApplicationAction(
  id: string,
  stage: ApplicationStage,
  index: number,
): Promise<ActionState> {
  const { userId, db, today } = await context();
  return done(
    await toActionState(async () => await moveApplication(db, userId, id, stage, index, today)),
  );
}

/** Marks a follow-up done: clears it, or schedules the next one `againInDays` from today. */
export async function completeFollowUpAction(
  id: string,
  againInDays: number | null,
): Promise<ActionState> {
  const { userId, db, today } = await context();
  return done(
    await toActionState(
      async () => {
        await setFollowUp(db, userId, id, nextFollowUp(today, againInDays));
        await completeMatchingTasks(db, userId, today, ["follow_up"], id);
      },
      againInDays === null ? "Follow-up done." : "Follow-up done, next one scheduled.",
    ),
  );
}

export async function deleteApplicationAction(id: string): Promise<ActionState> {
  const { userId, db } = await context();
  const state = await toActionState(async () => await deleteApplication(db, userId, id));
  if (state?.error) return state;
  revalidatePath("/", "layout");
  redirect("/applications");
}
