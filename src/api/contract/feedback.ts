import { z } from "zod";
import { FEEDBACK_KINDS, type FeedbackKind, type FeedbackStatus } from "@/core/domain";
import { defineOperation, longText } from "./define";
import type { Written } from "./dsa-writes";

export type FeedbackItem = {
  id: string;
  kind: FeedbackKind;
  title: string;
  description: string;
  status: FeedbackStatus;
  /** Our reply, if there is one. */
  reply: string;
  appVersion: string;
  createdAt: Date;
};

export const listFeedback = defineOperation<FeedbackItem[]>()({
  name: "feedback.list",
  summary: "Your bug reports and feature requests, with their status and our replies",
  access: "read",
  input: z.strictObject({
    kind: z.enum(FEEDBACK_KINDS).optional().describe("Only bugs or only features"),
  }),
  cli: { command: ["feedback", "list"], examples: ["prepareloop feedback list --kind bug"] },
});

export const submitFeedback = defineOperation<Written & { id: string }>()({
  name: "feedback.submit",
  summary: "Report a bug or request a feature",
  access: "write",
  input: z.strictObject({
    kind: z.enum(FEEDBACK_KINDS).describe("bug or feature"),
    title: z.string().min(1).describe("A short summary"),
    description: longText(z.string().min(1)).describe("What happened or what you'd like"),
    page: z.string().optional().describe("The page it relates to, e.g. /dsa"),
  }),
  cli: {
    command: ["feedback", "submit"],
    positional: ["title"],
    examples: [
      'prepareloop feedback submit "Revision queue is empty" --kind bug --description "I logged a failed attempt but nothing is due tomorrow."',
    ],
  },
});
