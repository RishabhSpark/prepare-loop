"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { Field, FormMessage } from "@/components/form/field";
import { ConfidenceDots, RatingSelect } from "@/components/sd/confidence";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useFormAction } from "@/hooks/use-form-action";
import type { ActionState } from "@/lib/forms";
import { SELF_RATING_LABELS } from "@/lib/sd-form";
import {
  createPracticeAction,
  deletePracticeAction,
  updatePracticeAction,
} from "./practice-actions";

export type PracticeRow = {
  id: string;
  problemName: string;
  date: string;
  selfRating: number;
  missed: string;
  notes: string;
};

function PracticeForm({
  practice,
  initialName,
  today,
  action,
  onDone,
}: {
  practice?: PracticeRow;
  initialName?: string;
  today: string;
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  onDone: () => void;
}) {
  const { state, pending, onSubmit } = useFormAction(action);
  useEffect(() => {
    if (state?.ok) onDone();
  }, [state, onDone]);
  const p = practice?.id ?? "new";
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <Field label="Design problem" htmlFor={`${p}-problem`} hint="e.g. URL shortener, chat app.">
        <Input
          id={`${p}-problem`}
          name="problemName"
          required
          autoFocus
          defaultValue={practice?.problemName ?? initialName}
        />
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Date" htmlFor={`${p}-date`}>
          <Input
            id={`${p}-date`}
            name="date"
            type="date"
            max={today}
            required
            defaultValue={practice?.date ?? today}
          />
        </Field>
        <Field label="How did it go?" htmlFor={`${p}-rating`}>
          <RatingSelect
            id={`${p}-rating`}
            name="selfRating"
            defaultValue={practice?.selfRating}
            labels={SELF_RATING_LABELS}
          />
        </Field>
      </div>
      <Field label="What I missed" htmlFor={`${p}-missed`}>
        <Textarea id={`${p}-missed`} name="missed" rows={3} defaultValue={practice?.missed} />
      </Field>
      <Field label="Notes" htmlFor={`${p}-notes`}>
        <Textarea id={`${p}-notes`} name="notes" rows={3} defaultValue={practice?.notes} />
      </Field>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>
          {practice ? "Save" : "Log practice"}
        </Button>
        <FormMessage state={state?.error ? state : undefined} />
      </div>
    </form>
  );
}

export function PracticeLog({
  practices,
  today,
  prefill,
}: {
  practices: PracticeRow[];
  today: string;
  prefill?: string;
}) {
  const [dialog, setDialog] = useState<{ practice?: PracticeRow; name?: string } | null>(
    prefill ? { name: prefill } : null,
  );
  const [pending, startTransition] = useTransition();
  const close = () => setDialog(null);

  return (
    <>
      <div className="mb-3 flex justify-end">
        <Button onClick={() => setDialog({})}>
          <Plus /> Log practice
        </Button>
      </div>
      {practices.length === 0 ? (
        <p className="text-muted-foreground py-8 text-center text-sm">
          No practice logged yet. After each design session, note how it went and what you missed.
        </p>
      ) : (
        <ul className="divide-y rounded-xl border">
          {practices.map((p) => (
            <li key={p.id} className="flex flex-col gap-2 p-4 md:flex-row md:items-start">
              <span className="text-muted-foreground w-24 shrink-0 text-sm tabular-nums">
                {p.date}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{p.problemName}</span>
                  <ConfidenceDots value={p.selfRating} />
                  <span className="text-muted-foreground text-xs">
                    {SELF_RATING_LABELS[p.selfRating]}
                  </span>
                </div>
                {p.missed && (
                  <p className="mt-1 text-sm whitespace-pre-wrap">
                    <span className="text-muted-foreground">Missed: </span>
                    {p.missed}
                  </p>
                )}
                {p.notes && (
                  <p className="text-muted-foreground mt-1 text-sm whitespace-pre-wrap">
                    {p.notes}
                  </p>
                )}
              </div>
              <div className="flex gap-1">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Edit ${p.problemName} on ${p.date}`}
                  onClick={() => setDialog({ practice: p })}
                >
                  <Pencil />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Delete ${p.problemName} on ${p.date}`}
                  disabled={pending}
                  onClick={() => {
                    if (!window.confirm("Delete this practice session?")) return;
                    startTransition(async () => {
                      const res = await deletePracticeAction(p.id);
                      if (res?.error) toast.error(res.error);
                    });
                  }}
                >
                  <Trash2 />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Dialog open={dialog !== null} onOpenChange={(o) => !o && close()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{dialog?.practice ? "Edit practice" : "Log practice"}</DialogTitle>
            <DialogDescription>
              A system design session and what you took from it.
            </DialogDescription>
          </DialogHeader>
          {dialog && (
            <PracticeForm
              key={dialog.practice?.id ?? "new"}
              practice={dialog.practice}
              initialName={dialog.name}
              today={today}
              action={
                dialog.practice
                  ? updatePracticeAction.bind(null, dialog.practice.id)
                  : createPracticeAction
              }
              onDone={close}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
