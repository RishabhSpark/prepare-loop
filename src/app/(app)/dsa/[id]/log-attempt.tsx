"use client";

import { useState } from "react";
import { AttemptFields } from "@/components/dsa/attempt-fields";
import { FormMessage } from "@/components/form/field";
import { Button } from "@/components/ui/button";
import { useFormAction } from "@/hooks/use-form-action";
import { logAttemptAction } from "../attempt-actions";

export function LogAttempt({ problemId, today }: { problemId: string; today: string }) {
  const { state, pending, onSubmit, formRef } = useFormAction(
    logAttemptAction.bind(null, problemId),
    { resetOnSuccess: true },
  );
  const [minutes, setMinutes] = useState("");

  // Clear the minutes after each successful log (adjusting state during render, not in an effect).
  const [seenState, setSeenState] = useState(state);
  if (state !== seenState) {
    setSeenState(state);
    if (state?.ok) setMinutes("");
  }

  return (
    <form
      ref={formRef}
      onSubmit={onSubmit}
      className="flex flex-col gap-4"
      aria-label="Log attempt"
    >
      <AttemptFields idPrefix="log" today={today} minutes={minutes} onMinutesChange={setMinutes} />
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Logging…" : "Log attempt"}
        </Button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}
