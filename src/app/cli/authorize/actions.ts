"use server";

import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import { decideDevice } from "@/db/repos/api-tokens";
import { NotFoundError } from "@/db/repos/errors";
import { str } from "@/lib/forms";
import { requireUserId } from "@/lib/session";

/**
 * Approves or denies a CLI login code for the signed-in user. The token is only created
 * when the CLI next polls, and belongs to whoever is signed in here.
 */
export async function decideDeviceAction(formData: FormData) {
  const userId = await requireUserId();
  const code = str(formData, "code");
  const approve = str(formData, "decision") === "approve";
  const access = str(formData, "access") === "read" ? "read" : "write";
  try {
    await decideDevice(
      await getDb(),
      userId,
      code,
      approve
        ? { approve: true, access, tokenName: str(formData, "tokenName") || "prepareloop CLI" }
        : { approve: false },
    );
  } catch (error) {
    if (error instanceof NotFoundError) redirect(`/cli/authorize?code=${encodeURIComponent(code)}`);
    throw error;
  }
  redirect(`/cli/authorize?done=${approve ? "approved" : "denied"}`);
}
