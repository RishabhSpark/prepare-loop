import type { InterviewOutcome, RoundType } from "@/core/domain";
import type { InterviewInput } from "@/db/repos/interviews";
import { num, str, text } from "./forms";

export function interviewFromForm(fd: FormData): InterviewInput {
  return {
    applicationId: str(fd, "applicationId"),
    roundType: str(fd, "roundType") as RoundType,
    scheduledDate: str(fd, "scheduledDate"),
    scheduledTime: str(fd, "scheduledTime"),
    durationMinutes: num(fd, "durationMinutes"),
    outcome: (str(fd, "outcome") || "pending") as InterviewOutcome,
    feedbackNotes: text(fd, "feedbackNotes"),
    patternIds: fd.getAll("patternIds").filter((v): v is string => typeof v === "string"),
  };
}
