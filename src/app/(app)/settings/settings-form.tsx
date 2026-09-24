"use client";

import { useFormAction } from "@/hooks/use-form-action";
import { TASK_KINDS, TASK_KIND_LABELS, type UserSettings } from "@/core/settings";
import { Field, FormMessage } from "@/components/form/field";
import { BasicSettingsFields } from "@/components/settings/basic-fields";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { saveSettingsAction } from "./actions";

function NumberField({
  name,
  label,
  value,
  hint,
  suffix,
  required = true,
}: {
  name: string;
  label: string;
  value: number | null;
  hint?: string;
  suffix?: string;
  required?: boolean;
}) {
  return (
    <Field label={label} htmlFor={name} hint={hint}>
      <div className="flex items-center gap-2">
        <Input
          id={name}
          name={name}
          type="number"
          min={1}
          required={required}
          defaultValue={value ?? ""}
        />
        {suffix && <span className="text-muted-foreground text-sm">{suffix}</span>}
      </div>
    </Field>
  );
}

export function SettingsForm({ settings }: { settings: UserSettings }) {
  const { state, pending, onSubmit } = useFormAction(saveSettingsAction);

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Schedule</CardTitle>
          <CardDescription>Your target and how much time you have.</CardDescription>
        </CardHeader>
        <CardContent>
          <BasicSettingsFields values={settings} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Revision</CardTitle>
          <CardDescription>
            How problems are rescheduled after each attempt. A new ladder applies from each
            problem&apos;s next attempt; current review dates are kept.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          <Field
            label="Clean-solve ladder (days)"
            htmlFor="revisionLadder"
            hint="Each clean solve moves one step up, e.g. 3, 7, 14, 30."
            className="sm:col-span-3"
          >
            <Input
              id="revisionLadder"
              name="revisionLadder"
              required
              defaultValue={settings.revisionLadder.join(", ")}
            />
          </Field>
          <NumberField
            name="hintsIntervalDays"
            label="Review after solving with hints"
            value={settings.hintsIntervalDays}
            suffix="days"
          />
          <NumberField
            name="failedIntervalDays"
            label="Review after failing"
            value={settings.failedIntervalDays}
            suffix="days"
          />
          <NumberField
            name="masteryCleanStreak"
            label="Clean solves in a row for mastery"
            value={settings.masteryCleanStreak}
          />
          <NumberField
            name="masteryMinIntervalDays"
            label="Minimum gap before the last clean solve"
            value={settings.masteryMinIntervalDays}
            suffix="days"
          />
          <NumberField
            name="masteredMaintenanceDays"
            label="Re-check mastered problems after"
            value={settings.masteredMaintenanceDays}
            suffix="days"
            hint="Leave blank to never resurface mastered problems."
            required={false}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Daily planner</CardTitle>
          <CardDescription>Time estimates used to fill your day.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          {TASK_KINDS.map((kind) => (
            <NumberField
              key={kind}
              name={`duration-${kind}`}
              label={TASK_KIND_LABELS[kind]}
              value={settings.taskDurations[kind]}
              suffix="min"
            />
          ))}
          <NumberField
            name="interviewPrepWindowDays"
            label="Prep for interviews within"
            value={settings.interviewPrepWindowDays}
            suffix="days"
          />
          <NumberField
            name="sdGapDays"
            label="Suggest system design if none in"
            value={settings.sdGapDays}
            suffix="days"
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Email sync</CardTitle>
          <CardDescription>
            How far back &ldquo;Sync email&rdquo; looks for job-related mail.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          <NumberField
            name="gmailLookbackDays"
            label="Look back"
            value={settings.gmailLookbackDays}
            suffix="days"
          />
        </CardContent>
      </Card>

      <div className="bg-background/95 sticky bottom-0 flex items-center gap-4 border-t py-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save settings"}
        </Button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}
