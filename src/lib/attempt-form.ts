import type { AttemptResult } from "@/core/domain";
import type { AttemptInput } from "@/db/repos/attempts";
import { num, str } from "./forms";

export function attemptFromForm(fd: FormData): AttemptInput {
  return {
    date: str(fd, "date"),
    result: str(fd, "result") as AttemptResult,
    minutes: num(fd, "minutes"),
    notes: typeof fd.get("notes") === "string" ? String(fd.get("notes")) : "",
  };
}

export const RESULT_LABELS: Record<AttemptResult, string> = {
  failed: "Failed",
  hints: "Solved with hints",
  clean: "Solved clean",
};
