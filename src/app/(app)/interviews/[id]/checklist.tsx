"use client";

import { X } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";
import { FormMessage } from "@/components/form/field";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { useFormAction } from "@/hooks/use-form-action";
import type { ActionState } from "@/lib/forms";
import { cn } from "@/lib/utils";
import {
  addChecklistItemAction,
  deleteChecklistItemAction,
  setChecklistItemDoneAction,
} from "../actions";

export type ChecklistRow = { id: string; text: string; done: boolean };

export function Checklist({ interviewId, items }: { interviewId: string; items: ChecklistRow[] }) {
  const { state, pending, onSubmit, formRef } = useFormAction(
    addChecklistItemAction.bind(null, interviewId),
    { resetOnSuccess: true },
  );
  const [busy, startTransition] = useTransition();
  const run = (fn: () => Promise<ActionState>) =>
    startTransition(async () => {
      const res = await fn();
      if (res?.error) toast.error(res.error);
    });
  const doneCount = items.filter((i) => i.done).length;

  return (
    <div className="flex flex-col gap-3">
      {items.length > 0 && (
        <p className="text-muted-foreground text-xs">
          {doneCount} of {items.length} done
        </p>
      )}
      <ul className="flex flex-col gap-1" aria-busy={busy}>
        {items.map((item) => (
          <li key={item.id} className="group flex items-center gap-2">
            <Checkbox
              id={`check-${item.id}`}
              checked={item.done}
              onCheckedChange={(v) => run(() => setChecklistItemDoneAction(item.id, v === true))}
            />
            <label
              htmlFor={`check-${item.id}`}
              className={cn("flex-1 text-sm", item.done && "text-muted-foreground line-through")}
            >
              {item.text}
            </label>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Remove "${item.text}"`}
              className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
              onClick={() => run(() => deleteChecklistItemAction(item.id))}
            >
              <X />
            </Button>
          </li>
        ))}
      </ul>
      <form ref={formRef} onSubmit={onSubmit} className="flex gap-2">
        <Input
          name="text"
          placeholder="Add a prep item…"
          aria-label="New checklist item"
          required
        />
        <Button type="submit" variant="outline" disabled={pending}>
          Add
        </Button>
      </form>
      <FormMessage state={state?.error ? state : undefined} />
    </div>
  );
}
