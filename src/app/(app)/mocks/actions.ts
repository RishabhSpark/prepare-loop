"use server";

import { revalidatePath } from "next/cache";
import { runAs } from "@/api/server/run";
import type { RoundType } from "@/core/domain";
import { fromOperation } from "@/lib/action-result";
import { num, str, text, type ActionState } from "@/lib/forms";
import { requireUserId } from "@/lib/session";

function mockFromForm(fd: FormData) {
  return {
    date: str(fd, "date"),
    type: str(fd, "type") as RoundType,
    partner: str(fd, "partner"),
    rating: num(fd, "rating") ?? Number.NaN,
    feedback: text(fd, "feedback"),
  };
}

function done(state: ActionState) {
  if (state?.ok) revalidatePath("/mocks");
  return state;
}

export async function createMockAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  const userId = await requireUserId();
  return done(await fromOperation(() => runAs(userId, "mocks.add", mockFromForm(fd)), "Logged."));
}

export async function updateMockAction(
  id: string,
  _p: ActionState,
  fd: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  return done(
    await fromOperation(
      () => runAs(userId, "mocks.update", { mock: id, ...mockFromForm(fd) }),
      "Saved.",
    ),
  );
}

export async function deleteMockAction(id: string): Promise<ActionState> {
  const userId = await requireUserId();
  return done(await fromOperation(() => runAs(userId, "mocks.delete", { mock: id })));
}
