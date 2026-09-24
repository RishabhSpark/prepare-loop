"use client";

import { ActionForm } from "@/components/form/action-form";
import { Field } from "@/components/form/field";
import { Textarea } from "@/components/ui/textarea";
import type { Reflection } from "@/db/repos/weekly-reviews";
import { saveReflectionAction } from "./actions";

export function ReflectionForm({
  week,
  reflection,
}: {
  week: string;
  reflection: Reflection | null;
}) {
  return (
    <ActionForm
      action={saveReflectionAction.bind(null, week)}
      submitLabel="Save reflection"
      showSuccessMessage
    >
      <Field label="What went well" htmlFor="wentWell">
        <Textarea id="wentWell" name="wentWell" rows={3} defaultValue={reflection?.wentWell} />
      </Field>
      <Field label="What to improve" htmlFor="toImprove">
        <Textarea id="toImprove" name="toImprove" rows={3} defaultValue={reflection?.toImprove} />
      </Field>
      <Field label="Focus for next week" htmlFor="nextWeekFocus">
        <Textarea
          id="nextWeekFocus"
          name="nextWeekFocus"
          rows={3}
          defaultValue={reflection?.nextWeekFocus}
        />
      </Field>
    </ActionForm>
  );
}
