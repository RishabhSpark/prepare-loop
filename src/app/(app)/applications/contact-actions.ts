"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/db/client";
import { createContact, deleteContact, markContacted, updateContact } from "@/db/repos/contacts";
import { toActionState } from "@/lib/action-result";
import { contactFromForm } from "@/lib/contact-form";
import type { ActionState } from "@/lib/forms";
import { requireUserId } from "@/lib/session";
import { loadUserContext } from "@/lib/user-context";

function done(state: ActionState) {
  if (state?.ok) revalidatePath("/", "layout");
  return state;
}

export async function createContactAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  const userId = await requireUserId();
  return done(toActionState(() => createContact(getDb(), userId, contactFromForm(fd)), "Added."));
}

export async function updateContactAction(
  id: string,
  _p: ActionState,
  fd: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  return done(
    toActionState(() => updateContact(getDb(), userId, id, contactFromForm(fd)), "Saved."),
  );
}

export async function markContactedAction(id: string): Promise<ActionState> {
  const userId = await requireUserId();
  const db = getDb();
  const { today } = loadUserContext(db, userId);
  return done(
    toActionState(() => markContacted(db, userId, id, today), "Marked as contacted today."),
  );
}

export async function deleteContactAction(id: string): Promise<ActionState> {
  const userId = await requireUserId();
  return done(toActionState(() => deleteContact(getDb(), userId, id)));
}
