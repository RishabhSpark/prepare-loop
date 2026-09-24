"use server";

import { revalidatePath } from "next/cache";
import { runAs } from "@/api/server/run";
import { fromOperation } from "@/lib/action-result";
import { contactFromForm } from "@/lib/contact-form";
import type { ActionState } from "@/lib/forms";
import { requireUserId } from "@/lib/session";

function done(state: ActionState) {
  if (state?.ok) revalidatePath("/", "layout");
  return state;
}

function fields(fd: FormData) {
  const c = contactFromForm(fd);
  const last = c.lastContactedDate ?? "";
  return {
    name: c.name,
    company: c.companyId ?? "",
    role: c.role ?? "",
    relationship: c.relationship ?? "",
    email: c.email ?? "",
    linkedin: c.linkedinUrl ?? "",
    notes: c.notes ?? "",
    ...(last ? { lastContacted: last } : {}),
  };
}

export async function createContactAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  const userId = await requireUserId();
  return done(await fromOperation(() => runAs(userId, "contacts.add", fields(fd)), "Added."));
}

export async function updateContactAction(
  id: string,
  _p: ActionState,
  fd: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  const input = fields(fd);
  return done(
    await fromOperation(
      () => runAs(userId, "contacts.update", { contact: id, lastContacted: "", ...input }),
      "Saved.",
    ),
  );
}

export async function markContactedAction(id: string): Promise<ActionState> {
  const userId = await requireUserId();
  return done(
    await fromOperation(
      () => runAs(userId, "contacts.contacted", { contact: id }),
      "Marked as contacted today.",
    ),
  );
}

export async function deleteContactAction(id: string): Promise<ActionState> {
  const userId = await requireUserId();
  return done(await fromOperation(() => runAs(userId, "contacts.delete", { contact: id })));
}
