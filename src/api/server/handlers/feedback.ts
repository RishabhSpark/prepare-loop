import "server-only";
import { createFeedback, listOwnFeedback } from "@/db/repos/feedback";
import type { HandlerMap } from "./types";

export const feedbackHandlers = {
  "feedback.list": async (ctx, input) =>
    (await listOwnFeedback(ctx.db, ctx.userId, input.kind)).map((f) => ({
      id: f.id,
      kind: f.kind,
      title: f.title,
      description: f.body,
      status: f.status,
      reply: f.adminNote,
      appVersion: f.appVersion,
      createdAt: f.createdAt,
    })),

  "feedback.submit": async (ctx, input) => {
    const f = await createFeedback(ctx.db, ctx.userId, input, {
      appVersion: process.env.NEXT_PUBLIC_APP_VERSION ?? "",
    });
    return {
      message: `Thanks, we got your ${f.kind === "bug" ? "bug report" : "feature request"}.`,
      id: f.id,
    };
  },
} satisfies HandlerMap<"feedback.list" | "feedback.submit">;
