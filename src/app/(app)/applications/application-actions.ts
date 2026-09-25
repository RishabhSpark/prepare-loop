"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { runAs } from "@/api/server/run";
import type { ApplicationStage } from "@/core/domain";
import { fromOperation } from "@/lib/action-result";
import { applicationFromForm } from "@/lib/application-form";
import type { ActionState } from "@/lib/forms";
import { requireUserId } from "@/lib/session";

function done(state: ActionState) {
  if (state?.ok) revalidatePath("/", "layout");
  return state;
}

function fields(fd: FormData) {
  const { input, newCompany } = applicationFromForm(fd);
  return {
    company: newCompany ? newCompany.name : input.companyId,
    companyTier: newCompany?.tier,
    role: input.role,
    source: input.source,
    stage: input.stage,
    applied: input.appliedDate ?? "",
    followUp: input.nextFollowUpDate ?? "",
    url: input.jobUrl ?? "",
    notes: input.notes ?? "",
  };
}

export async function createApplicationAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  const userId = await requireUserId();
  const { applied, followUp, companyTier, ...rest } = fields(fd);
  return done(
    await fromOperation(
      () =>
        runAs(userId, "applications.add", {
          ...rest,
          applied,
          followUp,
          ...(companyTier === undefined ? {} : { companyTier }),
        }),
      "Added.",
    ),
  );
}

export async function updateApplicationAction(
  id: string,
  _p: ActionState,
  fd: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  const f = fields(fd);
  return done(
    await fromOperation(
      () =>
        runAs(userId, "applications.update", {
          application: id,
          role: f.role,
          source: f.source,
          stage: f.stage,
          url: f.url,
          notes: f.notes,
          ...(f.company ? { company: f.company } : {}),
          applied: f.applied,
          followUp: f.followUp,
        }),
      "Saved.",
    ),
  );
}

export async function moveApplicationAction(
  id: string,
  stage: ApplicationStage,
  index: number,
): Promise<ActionState> {
  const userId = await requireUserId();
  return done(
    await fromOperation(() =>
      runAs(userId, "applications.move", { application: id, stage, position: index }),
    ),
  );
}

/** Marks a follow-up done: clears it, or schedules the next one `againInDays` from today. */
export async function completeFollowUpAction(
  id: string,
  againInDays: number | null,
): Promise<ActionState> {
  const userId = await requireUserId();
  return done(
    await fromOperation(
      () =>
        runAs(userId, "applications.follow-up", {
          application: id,
          done: true,
          ...(againInDays === null ? {} : { againInDays }),
        }),
      againInDays === null ? "Follow-up done." : "Follow-up done, next one scheduled.",
    ),
  );
}

export async function deleteApplicationAction(id: string): Promise<ActionState> {
  const userId = await requireUserId();
  const state = await fromOperation(() =>
    runAs(userId, "applications.delete", { application: id }),
  );
  if (state?.error) return state;
  revalidatePath("/", "layout");
  redirect("/applications");
}
