"use server";

import { signOut } from "@/auth";
import { getDb } from "@/db/client";
import { deleteAccount } from "@/db/repos/account";
import { DELETE_ACCOUNT_PHRASE, isDeleteConfirmation } from "@/lib/delete-account";
import { str, type ActionState } from "@/lib/forms";
import { requireUserId } from "@/lib/session";

/**
 * Deletes the signed-in user's account and all their data, then signs them out.
 * Browser-only on purpose: API tokens (the CLI and agents) can never do this.
 */
export async function deleteAccountAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  if (!isDeleteConfirmation(str(formData, "confirm"))) {
    return { error: `Type "${DELETE_ACCOUNT_PHRASE}" to confirm.` };
  }
  await deleteAccount(await getDb(), userId);
  await signOut({ redirectTo: "/signin?deleted=1" });
}
