import type { FeedbackKind, FeedbackStatus } from "@/db/schema/shared";

export const FEEDBACK_STATUS_LABELS: Record<FeedbackStatus, string> = {
  open: "Open",
  planned: "Planned",
  in_progress: "In progress",
  done: "Done",
  declined: "Declined",
};

export const FEEDBACK_COPY: Record<
  FeedbackKind,
  { title: string; description: string; titleLabel: string; bodyLabel: string; cta: string }
> = {
  bug: {
    title: "Report a bug",
    description: "Something broken or confusing? Tell us what happened and we'll look into it.",
    titleLabel: "What went wrong?",
    bodyLabel: "Steps to reproduce, what you expected, and what you saw instead",
    cta: "Send bug report",
  },
  feature: {
    title: "Request a feature",
    description: "Something you wish Prepare Loop did? Tell us what you're trying to get done.",
    titleLabel: "What would you like?",
    bodyLabel: "What you're trying to do, and why it matters to you",
    cta: "Send feature request",
  },
};
