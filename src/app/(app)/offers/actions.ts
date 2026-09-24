"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/db/client";
import { createOffer, deleteOffer, updateOffer } from "@/db/repos/offers";
import { toActionState } from "@/lib/action-result";
import { num, str, text, type ActionState } from "@/lib/forms";
import { requireUserId } from "@/lib/session";

function offerFromForm(fd: FormData) {
  return {
    applicationId: str(fd, "applicationId"),
    currency: str(fd, "currency"),
    base: num(fd, "base") ?? Number.NaN,
    bonus: num(fd, "bonus") ?? 0,
    equityTotal: num(fd, "equityTotal") ?? 0,
    equityVestingYears: num(fd, "equityVestingYears") ?? 0,
    signOn: num(fd, "signOn") ?? 0,
    otherNotes: text(fd, "otherNotes"),
    deadlineDate: str(fd, "deadlineDate"),
  };
}

function done(state: ActionState) {
  if (state?.ok) revalidatePath("/offers");
  return state;
}

export async function createOfferAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  const userId = await requireUserId();
  return done(
    await toActionState(
      async () => await createOffer(await getDb(), userId, offerFromForm(fd)),
      "Added.",
    ),
  );
}

export async function updateOfferAction(
  id: string,
  _p: ActionState,
  fd: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  return done(
    await toActionState(
      async () => await updateOffer(await getDb(), userId, id, offerFromForm(fd)),
      "Saved.",
    ),
  );
}

export async function deleteOfferAction(id: string): Promise<ActionState> {
  const userId = await requireUserId();
  return done(await toActionState(async () => await deleteOffer(await getDb(), userId, id)));
}
