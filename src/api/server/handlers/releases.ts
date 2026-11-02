import "server-only";
import { listReleaseNotes } from "@/db/repos/release-notes";
import type { HandlerMap } from "./types";

export const releaseHandlers = {
  // Release notes are the same for everyone: no user data involved.
  "releases.list": (ctx) => listReleaseNotes(ctx.db),
} satisfies HandlerMap<"releases.list">;
