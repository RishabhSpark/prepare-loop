import { auth } from "@/auth";
import { runAs } from "@/api/server/run";

/** Downloads all of the signed-in user's data as JSON. */
export async function GET() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return new Response("Not signed in", { status: 401 });
  const backup = await runAs(userId, "backup.export", {});
  const date = backup.exportedAt.slice(0, 10);
  return new Response(JSON.stringify(backup, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="prepare-loop-backup-${date}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
