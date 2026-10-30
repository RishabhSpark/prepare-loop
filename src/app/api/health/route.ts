import { getDb, pingDb } from "@/db/client";

/**
 * Health check for the host's uptime monitor and the container HEALTHCHECK. Public, and
 * deliberately says nothing beyond whether the app and its database are up.
 */
export const dynamic = "force-dynamic";

export async function GET() {
  const version = process.env.NEXT_PUBLIC_APP_VERSION ?? "unknown";
  const commit = (process.env.VERCEL_GIT_COMMIT_SHA ?? process.env.GIT_SHA ?? "").slice(0, 7);
  const headers = { "Cache-Control": "no-store" };
  try {
    await pingDb(await getDb());
    return Response.json({ status: "ok", version, commit: commit || null }, { headers });
  } catch (error) {
    console.error(
      JSON.stringify({ level: "error", msg: "health check failed", error: String(error) }),
    );
    return Response.json({ status: "error", version }, { status: 503, headers });
  }
}
