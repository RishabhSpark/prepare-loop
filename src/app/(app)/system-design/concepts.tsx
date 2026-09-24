"use client";

import { ExternalLink, Pencil, Plus, Trash2 } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { Field, FormMessage } from "@/components/form/field";
import { ConfidenceDots, RatingSelect } from "@/components/sd/confidence";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { CONFIDENCE_LABELS } from "@/core/system-design";
import { useFormAction } from "@/hooks/use-form-action";
import type { ActionState } from "@/lib/forms";
import {
  createConceptAction,
  deleteConceptAction,
  reviewConceptAction,
  updateConceptAction,
} from "./concept-actions";

export type ConceptRow = {
  id: string;
  name: string;
  category: string;
  confidence: number;
  notes: string;
  resourceLinks: string[];
  lastReviewedLabel: string;
};

function ConceptForm({
  concept,
  categories,
  action,
  onDone,
}: {
  concept?: ConceptRow;
  categories: string[];
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  onDone: () => void;
}) {
  const { state, pending, onSubmit } = useFormAction(action);
  useEffect(() => {
    if (state?.ok) onDone();
  }, [state, onDone]);
  const p = concept?.id ?? "new";
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" htmlFor={`${p}-name`}>
          <Input id={`${p}-name`} name="name" required defaultValue={concept?.name} autoFocus />
        </Field>
        <Field label="Category" htmlFor={`${p}-category`} hint="Your own grouping, e.g. storage.">
          <Input
            id={`${p}-category`}
            name="category"
            list="concept-categories"
            defaultValue={concept?.category}
          />
          <datalist id="concept-categories">
            {categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </Field>
      </div>
      <Field label="Confidence" htmlFor={`${p}-confidence`}>
        <RatingSelect id={`${p}-confidence`} name="confidence" defaultValue={concept?.confidence} />
      </Field>
      <Field label="Notes" htmlFor={`${p}-notes`}>
        <Textarea id={`${p}-notes`} name="notes" rows={4} defaultValue={concept?.notes} />
      </Field>
      <Field label="Resource links" htmlFor={`${p}-links`} hint="One URL per line.">
        <Textarea
          id={`${p}-links`}
          name="resourceLinks"
          rows={3}
          defaultValue={concept?.resourceLinks.join("\n")}
        />
      </Field>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>
          {concept ? "Save" : "Add concept"}
        </Button>
        <FormMessage state={state?.error ? state : undefined} />
      </div>
    </form>
  );
}

function ReviewControl({ concept }: { concept: ConceptRow }) {
  const [pending, startTransition] = useTransition();
  const [confidence, setConfidence] = useState(String(concept.confidence));
  return (
    <div className="flex items-center gap-1">
      <div className="w-28">
        <NativeSelect
          aria-label={`Confidence after reviewing ${concept.name}`}
          value={confidence}
          onChange={(e) => setConfidence(e.target.value)}
          className="w-full"
        >
          {[1, 2, 3, 4, 5].map((i) => (
            <option key={i} value={i}>
              {i} · {CONFIDENCE_LABELS[i]}
            </option>
          ))}
        </NativeSelect>
      </div>
      <Button
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const res = await reviewConceptAction(concept.id, Number(confidence));
            if (res?.error) toast.error(res.error);
            else toast.success(`${concept.name}: reviewed.`);
          })
        }
      >
        Reviewed
      </Button>
    </div>
  );
}

export function Concepts({
  concepts,
  categories,
  toolbar,
}: {
  concepts: ConceptRow[];
  categories: string[];
  toolbar?: React.ReactNode;
}) {
  const [dialog, setDialog] = useState<
    { mode: "new" } | { mode: "edit"; concept: ConceptRow } | null
  >(null);
  const [pending, startTransition] = useTransition();
  const close = () => setDialog(null);

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">{toolbar}</div>
        <Button onClick={() => setDialog({ mode: "new" })}>
          <Plus /> Add concept
        </Button>
      </div>
      {concepts.length === 0 ? (
        <p className="text-muted-foreground py-8 text-center text-sm">
          No concepts here yet. Add the topics you want to be solid on (caching, sharding, queues…).
        </p>
      ) : (
        <ul className="divide-y rounded-xl border">
          {concepts.map((c) => (
            <li key={c.id} className="flex flex-col gap-2 p-4 md:flex-row md:items-center">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{c.name}</span>
                  {c.category && <Badge variant="outline">{c.category}</Badge>}
                  <ConfidenceDots value={c.confidence} />
                </div>
                <div className="text-muted-foreground mt-1 flex flex-wrap gap-x-3 text-xs">
                  <span>Reviewed {c.lastReviewedLabel}</span>
                  {c.resourceLinks.map((l, i) => (
                    <a
                      key={l + i}
                      href={l}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="inline-flex items-center gap-0.5 underline"
                    >
                      {new URL(l).hostname}
                      <ExternalLink className="size-3" />
                    </a>
                  ))}
                </div>
                {c.notes && (
                  <details className="mt-1 text-sm">
                    <summary className="text-muted-foreground cursor-pointer text-xs">
                      Notes
                    </summary>
                    <p className="mt-1 whitespace-pre-wrap">{c.notes}</p>
                  </details>
                )}
              </div>
              <div className="flex items-center gap-1">
                <ReviewControl concept={c} />
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Edit ${c.name}`}
                  onClick={() => setDialog({ mode: "edit", concept: c })}
                >
                  <Pencil />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Delete ${c.name}`}
                  disabled={pending}
                  onClick={() => {
                    if (!window.confirm(`Delete "${c.name}" and its review history?`)) return;
                    startTransition(async () => {
                      const res = await deleteConceptAction(c.id);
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
            <DialogTitle>{dialog?.mode === "edit" ? "Edit concept" : "Add concept"}</DialogTitle>
            <DialogDescription>
              A system design topic you want to be confident about.
            </DialogDescription>
          </DialogHeader>
          {dialog && (
            <ConceptForm
              key={dialog.mode === "edit" ? dialog.concept.id : "new"}
              concept={dialog.mode === "edit" ? dialog.concept : undefined}
              categories={categories}
              action={
                dialog.mode === "edit"
                  ? updateConceptAction.bind(null, dialog.concept.id)
                  : createConceptAction
              }
              onDone={close}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
