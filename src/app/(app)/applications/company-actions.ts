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
  return done(
    await toActionState(
      async () => await createCompany(await getDb(), userId, companyFromForm(fd)),
      "Added.",
    ),
  );
}

export async function updateCompanyAction(
  id: string,
  _p: ActionState,
  fd: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  return done(
    await toActionState(
      async () => await updateCompany(await getDb(), userId, id, companyFromForm(fd)),
      "Saved.",
    ),
  );
}

export async function deleteCompanyAction(id: string): Promise<ActionState> {
  const userId = await requireUserId();
  return done(await toActionState(async () => await deleteCompany(await getDb(), userId, id)));
}
