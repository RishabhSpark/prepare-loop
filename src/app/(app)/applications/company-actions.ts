"use server";

import { revalidatePath } from "next/cache";
import { runAs } from "@/api/server/run";
import { fromOperation } from "@/lib/action-result";
import { companyFromForm } from "@/lib/company-form";
import type { ActionState } from "@/lib/forms";
import { requireUserId } from "@/lib/session";

function done(state: ActionState) {
  if (state?.ok) revalidatePath("/", "layout");
  return state;
}

function fields(fd: FormData) {
  const c = companyFromForm(fd);
  return { name: c.name, tier: c.tier, website: c.website ?? "", notes: c.notes ?? "" };
}

export async function createCompanyAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  const userId = await requireUserId();
  return done(await fromOperation(() => runAs(userId, "companies.add", fields(fd)), "Added."));
}

export async function updateCompanyAction(
  id: string,
  _p: ActionState,
  fd: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  return done(
    await fromOperation(
      () => runAs(userId, "companies.update", { company: id, ...fields(fd) }),
      "Saved.",
    ),
  );
}

export async function deleteCompanyAction(id: string): Promise<ActionState> {
  const userId = await requireUserId();
  return done(await fromOperation(() => runAs(userId, "companies.delete", { company: id })));
}
