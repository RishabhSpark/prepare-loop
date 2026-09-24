"use client";

import { Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { ActionForm } from "@/components/form/action-form";
import { DeleteButton } from "@/components/form/delete-button";
import { Field } from "@/components/form/field";
import { FormDialog } from "@/components/form/form-dialog";
import { ConfidenceDots, RatingSelect } from "@/components/sd/confidence";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { ROUND_TYPES, type RoundType } from "@/core/domain";
import { ROUND_LABELS } from "@/lib/pipeline-labels";
import { SELF_RATING_LABELS } from "@/lib/sd-form";
import { createMockAction, deleteMockAction, updateMockAction } from "./actions";

export type MockRow = {
  id: string;
  date: string;
  type: RoundType;
  partner: string;
  rating: number;
  feedback: string;
};

function MockFields({ mock, today }: { mock?: MockRow; today: string }) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Date" htmlFor="mock-date">
          <Input
            id="mock-date"
            name="date"
            type="date"
            max={today}
            required
            defaultValue={mock?.date ?? today}
          />
        </Field>
        <Field label="Type" htmlFor="mock-type">
          <NativeSelect
            className="w-full"
            id="mock-type"
            name="type"
            defaultValue={mock?.type ?? "dsa"}
          >
            {ROUND_TYPES.map((r) => (
              <option key={r} value={r}>
                {ROUND_LABELS[r]}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Partner or platform" htmlFor="mock-partner">
          <Input id="mock-partner" name="partner" defaultValue={mock?.partner} />
        </Field>
        <Field label="Rating" htmlFor="mock-rating">
          <RatingSelect
            id="mock-rating"
            name="rating"
            defaultValue={mock?.rating}
            labels={SELF_RATING_LABELS}
          />
        </Field>
      </div>
      <Field label="Feedback" htmlFor="mock-feedback">
        <Textarea id="mock-feedback" name="feedback" rows={4} defaultValue={mock?.feedback} />
      </Field>
    </>
  );
}

export function Mocks({ mocks, today }: { mocks: MockRow[]; today: string }) {
  const [editing, setEditing] = useState<MockRow | "new" | null>(null);
  const close = () => setEditing(null);
  return (
    <>
      <div className="mb-3 flex justify-end">
        <Button onClick={() => setEditing("new")}>
          <Plus /> Log mock
        </Button>
      </div>
      {mocks.length === 0 ? (
        <p className="text-muted-foreground py-8 text-center text-sm">
          No mock interviews logged yet. After each one, note how it went and the feedback.
        </p>
      ) : (
        <ul className="divide-y rounded-xl border">
          {mocks.map((m) => (
            <li key={m.id} className="flex flex-col gap-2 p-4 md:flex-row md:items-start">
              <span className="text-muted-foreground w-24 shrink-0 text-sm tabular-nums">
                {m.date}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="secondary">{ROUND_LABELS[m.type]}</Badge>
                  {m.partner && <span className="text-sm">{m.partner}</span>}
                  <ConfidenceDots value={m.rating} />
                </div>
                {m.feedback && <p className="mt-1 text-sm whitespace-pre-wrap">{m.feedback}</p>}
              </div>
              <div className="flex gap-1">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Edit mock on ${m.date}`}
                  onClick={() => setEditing(m)}
                >
                  <Pencil />
                </Button>
                <DeleteButton
                  label={`Delete mock on ${m.date}`}
                  confirmText="Delete this mock interview?"
                  action={() => deleteMockAction(m.id)}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
      <FormDialog
        open={editing !== null}
        onClose={close}
        title={editing === "new" ? "Log mock interview" : "Edit mock interview"}
      >
        {editing && (
          <ActionForm
            key={editing === "new" ? "new" : editing.id}
            action={editing === "new" ? createMockAction : updateMockAction.bind(null, editing.id)}
            onSuccess={close}
            submitLabel={editing === "new" ? "Log mock" : "Save"}
          >
            <MockFields mock={editing === "new" ? undefined : editing} today={today} />
          </ActionForm>
        )}
      </FormDialog>
    </>
  );
}
