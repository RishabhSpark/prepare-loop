import { auth } from "@/auth";
import { exportUserData } from "@/db/backup";
import { getDb } from "@/db/client";

/** Downloads all of the signed-in user's data as JSON. */
export async function GET() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return new Response("Not signed in", { status: 401 });
  const backup = await exportUserData(await getDb(), userId);
  const date = backup.exportedAt.slice(0, 10);
  return new Response(JSON.stringify(backup, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="offer-loop-backup-${date}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
