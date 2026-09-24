"use client";

import { Field } from "@/components/form/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ATTEMPT_RESULTS, type AttemptResult } from "@/core/domain";
import { RESULT_LABELS } from "@/lib/attempt-form";
import { cn } from "@/lib/utils";

const RESULT_CLASSES: Record<AttemptResult, string> = {
  failed: "peer-checked:bg-rose-600 peer-checked:text-white peer-checked:border-rose-600",
  hints: "peer-checked:bg-amber-500 peer-checked:text-white peer-checked:border-amber-500",
  clean: "peer-checked:bg-emerald-600 peer-checked:text-white peer-checked:border-emerald-600",
};

export function ResultPicker({
  idPrefix,
  defaultValue,
}: {
  idPrefix: string;
  defaultValue?: AttemptResult;
}) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-sm font-medium">Result</legend>
      <div className="flex flex-wrap gap-2">
        {ATTEMPT_RESULTS.map((r) => (
          <label key={r} htmlFor={`${idPrefix}-result-${r}`} className="cursor-pointer">
            <input
              type="radio"
              id={`${idPrefix}-result-${r}`}
              name="result"
              value={r}
              required
              defaultChecked={defaultValue === r}
              className="peer sr-only"
            />
            <span
              className={cn(
                "peer-focus-visible:ring-ring/50 inline-flex h-9 items-center rounded-md border px-3 text-sm transition-colors peer-focus-visible:ring-[3px]",
                "hover:bg-accent",
                RESULT_CLASSES[r],
              )}
            >
              {RESULT_LABELS[r]}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function AttemptFields({
  idPrefix,
  today,
  defaults,
  minutes,
  onMinutesChange,
}: {
  idPrefix: string;
  today: string;
  defaults?: { date: string; result: AttemptResult; minutes: number | null; notes: string };
  /** Controlled minutes (used by the timer); uncontrolled when omitted. */
  minutes?: string;
  onMinutesChange?: (value: string) => void;
}) {
  const controlled = minutes !== undefined;
  return (
    <div className="flex flex-col gap-4">
      <ResultPicker idPrefix={idPrefix} defaultValue={defaults?.result} />
      <div className="grid grid-cols-2 gap-4">
        <Field label="Date" htmlFor={`${idPrefix}-date`}>
          <Input
            id={`${idPrefix}-date`}
            name="date"
            type="date"
            max={today}
            required
            defaultValue={defaults?.date ?? today}
          />
        </Field>
        <Field label="Time taken (minutes)" htmlFor={`${idPrefix}-minutes`}>
          <Input
            id={`${idPrefix}-minutes`}
            name="minutes"
            type="number"
            min={0}
            max={1440}
            {...(controlled
              ? { value: minutes, onChange: (e) => onMinutesChange?.(e.target.value) }
              : { defaultValue: defaults?.minutes ?? "" })}
          />
        </Field>
      </div>
      <Field label="Notes" htmlFor={`${idPrefix}-notes`}>
        <Textarea
          id={`${idPrefix}-notes`}
          name="notes"
          rows={3}
          placeholder="What tripped you up? What was the trick?"
          defaultValue={defaults?.notes ?? ""}
        />
      </Field>
    </div>
  );
}
