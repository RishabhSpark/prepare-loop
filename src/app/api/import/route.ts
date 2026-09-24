import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { ApiError } from "@/api/server/errors";
import { runAs } from "@/api/server/run";

const MAX_BYTES = 25 * 1024 * 1024;

/** Replaces all of the signed-in user's data with an uploaded backup. */
export async function POST(request: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return Response.json({ error: "Not signed in" }, { status: 401 });

  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_BYTES)
    return Response.json({ error: "Backup file is too large" }, { status: 413 });

  const text = await request.text();
  try {
    const { restored } = await runAs(userId, "backup.import", { backup: text });
    revalidatePath("/", "layout");
    return Response.json({ ok: true, counts: restored });
  } catch (error) {
    if (error instanceof ApiError && error.code === "invalid_input")
      return Response.json({ error: error.message }, { status: 400 });
    throw error;
  }
}
