"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/db/client";
import { createCompany, deleteCompany, updateCompany } from "@/db/repos/companies";
import { toActionState } from "@/lib/action-result";
import { companyFromForm } from "@/lib/company-form";
import type { ActionState } from "@/lib/forms";
import { requireUserId } from "@/lib/session";

function done(state: ActionState) {
  if (state?.ok) revalidatePath("/", "layout");
  return state;
}

export async function createCompanyAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  const userId = await requireUserId();
  return done(toActionState(() => createCompany(getDb(), userId, companyFromForm(fd)), "Added."));
}

export async function updateCompanyAction(
  id: string,
  _p: ActionState,
  fd: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  return done(
    toActionState(() => updateCompany(getDb(), userId, id, companyFromForm(fd)), "Saved."),
  );
}

export async function deleteCompanyAction(id: string): Promise<ActionState> {
  const userId = await requireUserId();
  return done(toActionState(() => deleteCompany(getDb(), userId, id)));
}
