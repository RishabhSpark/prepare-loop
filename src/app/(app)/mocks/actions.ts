"use server";

import { revalidatePath } from "next/cache";
import type { RoundType } from "@/core/domain";
import { getDb } from "@/db/client";
import { createMock, deleteMock, updateMock } from "@/db/repos/mocks";
import { toActionState } from "@/lib/action-result";
import { num, str, text, type ActionState } from "@/lib/forms";
import { requireUserId } from "@/lib/session";
import { loadUserContext } from "@/lib/user-context";

function mockFromForm(fd: FormData) {
  return {
    date: str(fd, "date"),
    type: str(fd, "type") as RoundType,
    partner: str(fd, "partner"),
    rating: num(fd, "rating") ?? Number.NaN,
    feedback: text(fd, "feedback"),
  };
}

async function ctx() {
  const userId = await requireUserId();
  const db = await getDb();
  return { userId, db, today: (await loadUserContext(db, userId)).today };
}

function done(state: ActionState) {
  if (state?.ok) revalidatePath("/mocks");
  return state;
}

export async function createMockAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  const { userId, db, today } = await ctx();
  return done(
    await toActionState(
      async () => await createMock(db, userId, mockFromForm(fd), today),
      "Logged.",
    ),
  );
}

export async function updateMockAction(
  id: string,
  _p: ActionState,
  fd: FormData,
): Promise<ActionState> {
  const { userId, db, today } = await ctx();
  return done(
    await toActionState(
      async () => await updateMock(db, userId, id, mockFromForm(fd), today),
      "Saved.",
    ),
  );
}

export async function deleteMockAction(id: string): Promise<ActionState> {
  const { userId, db } = await ctx();
  return done(await toActionState(async () => await deleteMock(db, userId, id)));
}
