import { Badge } from "@/components/ui/badge";
import type { Difficulty, ProblemStatus } from "@/db/schema";
import { DIFFICULTY_LABELS, STATUS_LABELS } from "@/lib/problem-form";
import { cn } from "@/lib/utils";

const DIFFICULTY_CLASSES: Record<Difficulty, string> = {
  easy: "border-emerald-500/40 text-emerald-700 dark:text-emerald-400",
  medium: "border-amber-500/40 text-amber-700 dark:text-amber-400",
  hard: "border-rose-500/40 text-rose-700 dark:text-rose-400",
};

export function DifficultyBadge({ difficulty }: { difficulty: Difficulty }) {
  return (
    <Badge variant="outline" className={cn(DIFFICULTY_CLASSES[difficulty])}>
      {DIFFICULTY_LABELS[difficulty]}
    </Badge>
  );
}

export function StatusBadge({ status }: { status: ProblemStatus }) {
  return (
    <Badge variant={status === "mastered" ? "default" : "secondary"}>{STATUS_LABELS[status]}</Badge>
  );
}
