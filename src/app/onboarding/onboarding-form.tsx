"use client";

import { useFormAction } from "@/hooks/use-form-action";
import { BasicSettingsFields } from "@/components/settings/basic-fields";
import { FormMessage } from "@/components/form/field";
import { Button } from "@/components/ui/button";
import { completeOnboardingAction } from "./actions";

export function OnboardingForm() {
  const { state, pending, onSubmit } = useFormAction(completeOnboardingAction);
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-6">
      <BasicSettingsFields
        values={{
          timeZone: null,
          targetDate: null,
          minutesByWeekday: null,
          dailyNewProblemGoal: null,
        }}
      />
      <FormMessage state={state} />
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Start"}
        </Button>
      </div>
    </form>
  );
}
