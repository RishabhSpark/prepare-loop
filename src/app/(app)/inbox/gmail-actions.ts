"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/db/client";
import { deleteGmailConnection, loadGmailTokens } from "@/db/repos/gmail";
import type { ActionState } from "@/lib/forms";
import { requireUserId } from "@/lib/session";
import { revokeToken } from "@/server/google";

/** Forgets the Gmail tokens and revokes them at Google. Processed messages are kept. */
export async function disconnectGmailAction(): Promise<ActionState> {
  const userId = await requireUserId();
  const db = await getDb();
  const tokens = await loadGmailTokens(db, userId);
  await deleteGmailConnection(db, userId);
  if (tokens) await revokeToken(fetch, tokens.refreshToken).catch(() => undefined);
  revalidatePath("/inbox");
  return { ok: true, message: "Gmail disconnected." };
}
