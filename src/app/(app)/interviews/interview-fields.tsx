"use client";

import { Field } from "@/components/form/field";
import { PatternPicker, type PatternOption } from "@/components/dsa/pattern-picker";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import {
  INTERVIEW_OUTCOMES,
  ROUND_TYPES,
  type InterviewOutcome,
  type RoundType,
} from "@/core/domain";
import { OUTCOME_LABELS, ROUND_LABELS } from "@/lib/pipeline-labels";

export type ApplicationOption = { id: string; label: string };

export type InterviewValues = {
  applicationId: string;
  roundType: RoundType;
  scheduledDate: string;
  scheduledTime: string | null;
  durationMinutes: number | null;
  outcome: InterviewOutcome;
  feedbackNotes: string;
  patternIds: string[];
};

export function InterviewFields({
  applications,
  patterns,
  values,
  defaultApplicationId,
  today,
}: {
  applications: ApplicationOption[];
  patterns: PatternOption[];
  values?: InterviewValues;
  defaultApplicationId?: string;
  today: string;
}) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Application" htmlFor="iv-app">
          <NativeSelect
            className="w-full"
            id="iv-app"
            name="applicationId"
            defaultValue={values?.applicationId ?? defaultApplicationId ?? applications[0]?.id}
          >
            {applications.map((a) => (
              <option key={a.id} value={a.id}>
                {a.label}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Round" htmlFor="iv-round">
          <NativeSelect
            className="w-full"
            id="iv-round"
            name="roundType"
            defaultValue={values?.roundType ?? "dsa"}
          >
            {ROUND_TYPES.map((r) => (
              <option key={r} value={r}>
                {ROUND_LABELS[r]}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Date" htmlFor="iv-date">
          <Input
            id="iv-date"
            name="scheduledDate"
            type="date"
            required
            defaultValue={values?.scheduledDate ?? today}
          />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Time" htmlFor="iv-time">
            <Input
              id="iv-time"
              name="scheduledTime"
              type="time"
              defaultValue={values?.scheduledTime ?? ""}
            />
          </Field>
          <Field label="Minutes" htmlFor="iv-duration">
            <Input
              id="iv-duration"
              name="durationMinutes"
              type="number"
              min={1}
              defaultValue={values?.durationMinutes ?? ""}
            />
          </Field>
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">Focus patterns (optional)</span>
        <p className="text-muted-foreground text-xs">
          Problems from these patterns are suggested when you prep for this interview.
        </p>
        <PatternPicker patterns={patterns} defaultSelected={values?.patternIds} />
      </div>
      {values && (
        <>
          <Field label="Outcome" htmlFor="iv-outcome">
            <NativeSelect
              className="w-full"
              id="iv-outcome"
              name="outcome"
              defaultValue={values.outcome}
            >
              {INTERVIEW_OUTCOMES.map((o) => (
                <option key={o} value={o}>
                  {OUTCOME_LABELS[o]}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Feedback notes" htmlFor="iv-feedback">
            <Textarea
              id="iv-feedback"
              name="feedbackNotes"
              rows={4}
              defaultValue={values.feedbackNotes}
            />
          </Field>
        </>
      )}
    </>
  );
}
