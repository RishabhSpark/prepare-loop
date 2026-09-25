"use server";

import { revalidatePath } from "next/cache";
import { runAs } from "@/api/server/run";
import { fromOperation } from "@/lib/action-result";
import { num, str, text, type ActionState } from "@/lib/forms";
import { requireUserId } from "@/lib/session";

function offerFromForm(fd: FormData) {
  const deadline = str(fd, "deadlineDate");
  return {
    currency: str(fd, "currency"),
    base: num(fd, "base") ?? Number.NaN,
    bonus: num(fd, "bonus") ?? 0,
    equity: num(fd, "equityTotal") ?? 0,
    vestingYears: num(fd, "equityVestingYears") ?? 0,
    signOn: num(fd, "signOn") ?? 0,
    notes: text(fd, "otherNotes"),
    deadline,
  };
}

function done(state: ActionState) {
  if (state?.ok) revalidatePath("/offers");
  return state;
}

export async function createOfferAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  const userId = await requireUserId();
  return done(
    await fromOperation(
      () =>
        runAs(userId, "offers.add", {
          application: str(fd, "applicationId"),
          ...offerFromForm(fd),
        }),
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
    await fromOperation(
      () => runAs(userId, "offers.update", { offer: id, ...offerFromForm(fd) }),
      "Saved.",
    ),
  );
}

export async function deleteOfferAction(id: string): Promise<ActionState> {
  const userId = await requireUserId();
  return done(await fromOperation(() => runAs(userId, "offers.delete", { offer: id })));
}
