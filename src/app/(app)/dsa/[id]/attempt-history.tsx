"use client";

import { Pencil, Trash2 } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { AttemptFields } from "@/components/dsa/attempt-fields";
import { FormMessage } from "@/components/form/field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { AttemptResult } from "@/core/domain";
import { useFormAction } from "@/hooks/use-form-action";
import { RESULT_LABELS } from "@/lib/attempt-form";
import { cn } from "@/lib/utils";
import { deleteAttemptAction, updateAttemptAction } from "../attempt-actions";

export type AttemptRow = {
  id: string;
  date: string;
  result: AttemptResult;
  minutes: number | null;
  notes: string;
};

const RESULT_BADGE: Record<AttemptResult, string> = {
  failed: "border-rose-500/40 text-rose-700 dark:text-rose-400",
  hints: "border-amber-500/40 text-amber-700 dark:text-amber-400",
  clean: "border-emerald-500/40 text-emerald-700 dark:text-emerald-400",
};

export function ResultBadge({ result }: { result: AttemptResult }) {
  return (
    <Badge variant="outline" className={cn(RESULT_BADGE[result])}>
      {RESULT_LABELS[result]}
    </Badge>
  );
}

function EditAttempt({
  attempt,
  today,
  onDone,
}: {
  attempt: AttemptRow;
  today: string;
  onDone: () => void;
}) {
  const { state, pending, onSubmit } = useFormAction(updateAttemptAction.bind(null, attempt.id));
  useEffect(() => {
    if (state?.ok) onDone();
  }, [state, onDone]);
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <AttemptFields idPrefix={`edit-${attempt.id}`} today={today} defaults={attempt} />
      <p className="text-muted-foreground text-xs">
        Saving recalculates this problem&apos;s schedule from its full history.
      </p>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>
          Save
        </Button>
        <FormMessage state={state?.error ? state : undefined} />
      </div>
    </form>
  );
}

export function AttemptHistory({ attempts, today }: { attempts: AttemptRow[]; today: string }) {
  const [editing, setEditing] = useState<AttemptRow | null>(null);
  const [pending, startTransition] = useTransition();

  if (attempts.length === 0) {
    return <p className="text-muted-foreground text-sm">No attempts yet.</p>;
  }

  return (
    <>
      <ul className="divide-y">
        {attempts.map((a) => (
          <li key={a.id} className="flex flex-wrap items-start gap-3 py-3">
            <span className="text-muted-foreground w-24 shrink-0 text-sm tabular-nums">
              {a.date}
            </span>
            <ResultBadge result={a.result} />
            <span className="text-muted-foreground w-16 text-sm tabular-nums">
              {a.minutes === null ? "—" : `${a.minutes} min`}
            </span>
            <p className="min-w-0 flex-1 text-sm whitespace-pre-wrap">{a.notes}</p>
            <div className="ml-auto flex gap-1">
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Edit attempt on ${a.date}`}
                onClick={() => setEditing(a)}
              >
                <Pencil />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Delete attempt on ${a.date}`}
                disabled={pending}
                onClick={() => {
                  if (!window.confirm("Delete this attempt? The schedule will be recalculated."))
                    return;
                  startTransition(async () => {
                    const result = await deleteAttemptAction(a.id);
                    if (result?.error) toast.error(result.error);
                  });
                }}
              >
                <Trash2 />
              </Button>
            </div>
          </li>
        ))}
      </ul>
      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit attempt</DialogTitle>
            <DialogDescription>Fix the date, result, time or notes.</DialogDescription>
          </DialogHeader>
          {editing && (
            <EditAttempt
              key={editing.id}
              attempt={editing}
              today={today}
              onDone={() => setEditing(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
