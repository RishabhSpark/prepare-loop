import type { ListProgress } from "@/core/lists";
import { cn } from "@/lib/utils";

/** "21/75 completed" with a bar; mastered is shown as a darker segment inside completed. */
export function ListProgressBar({
  progress,
  className,
}: {
  progress: ListProgress;
  className?: string;
}) {
  const { total, completed, mastered } = progress;
  const pct = (n: number) => (total === 0 ? 0 : (n / total) * 100);
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <div
        className="bg-muted relative h-2 overflow-hidden rounded-full"
        role="progressbar"
        aria-label="Completed"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={completed}
      >
        <div
          className="bg-primary/40 absolute inset-y-0 left-0"
          style={{ width: `${pct(completed)}%` }}
        />
        <div
          className="bg-primary absolute inset-y-0 left-0"
          style={{ width: `${pct(mastered)}%` }}
        />
      </div>
      <p className="text-muted-foreground text-xs">
        <span className="text-foreground font-medium tabular-nums">
          {completed}/{total}
        </span>{" "}
        completed
        {mastered > 0 && <> · {mastered} mastered</>}
      </p>
    </div>
  );
}
