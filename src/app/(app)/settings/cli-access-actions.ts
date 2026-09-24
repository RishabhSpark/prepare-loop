"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/db/client";
import { createApiToken, revokeApiToken } from "@/db/repos/api-tokens";
import { toActionState } from "@/lib/action-result";
import { str, type ActionState } from "@/lib/forms";
import { requireUserId } from "@/lib/session";

export type CreateTokenState =
  { ok?: boolean; error?: string; message?: string; token?: string } | undefined;

/** Creates a token by hand (for machines without a browser). Its value is shown once. */
export async function createTokenAction(
  _prev: CreateTokenState,
  formData: FormData,
): Promise<CreateTokenState> {
  const userId = await requireUserId();
  let token: string | undefined;
  const state = await toActionState(async () => {
    ({ token } = await createApiToken(await getDb(), userId, {
      name: str(formData, "name"),
      access: str(formData, "access") === "read" ? "read" : "write",
    }));
  });
  if (!state?.ok) return state;
  revalidatePath("/settings");
  return { ok: true, token };
}

export async function revokeTokenAction(id: string): Promise<ActionState> {
  const userId = await requireUserId();
  const state = await toActionState(async () => revokeApiToken(await getDb(), userId, id));
  revalidatePath("/settings");
  return state;
}
