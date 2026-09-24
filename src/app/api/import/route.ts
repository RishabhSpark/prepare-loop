import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { BackupError, restoreUserData } from "@/db/backup";
import { getDb } from "@/db/client";

const MAX_BYTES = 25 * 1024 * 1024;

/** Replaces all of the signed-in user's data with an uploaded backup. */
export async function POST(request: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return Response.json({ error: "Not signed in" }, { status: 401 });

  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_BYTES)
    return Response.json({ error: "Backup file is too large" }, { status: 413 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "That file isn't valid JSON" }, { status: 400 });
  }
  try {
    const counts = await restoreUserData(await getDb(), userId, body);
    revalidatePath("/", "layout");
    return Response.json({ ok: true, counts });
  } catch (error) {
    if (error instanceof BackupError)
      return Response.json({ error: error.message }, { status: 400 });
    throw error;
  }
}
