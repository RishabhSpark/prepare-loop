import { handleApi } from "@/api/server/dispatch";
import { getDb } from "@/db/client";

/** The CLI and agent API. See src/api/server/dispatch.ts and docs/cli.md. */
export async function GET(request: Request, ctx: RouteContext<"/api/v1/[...path]">) {
  return handleApi(request, (await ctx.params).path, getDb);
}

export async function POST(request: Request, ctx: RouteContext<"/api/v1/[...path]">) {
  return handleApi(request, (await ctx.params).path, getDb);
}
