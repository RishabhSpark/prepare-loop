"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { AttemptFields } from "@/components/dsa/attempt-fields";
import { FormMessage } from "@/components/form/field";
import { Button } from "@/components/ui/button";
import { useFormAction } from "@/hooks/use-form-action";
import { logAttemptAction } from "../attempt-actions";

// Client-only: the timer restores its state from localStorage.
const AttemptTimer = dynamic(() => import("@/components/dsa/attempt-timer"), {
  ssr: false,
  loading: () => <div className="h-[50px] rounded-lg border" />,
});

export function LogAttempt({ problemId, today }: { problemId: string; today: string }) {
  const { state, pending, onSubmit, formRef } = useFormAction(
    logAttemptAction.bind(null, problemId),
    { resetOnSuccess: true },
  );
  const [minutes, setMinutes] = useState("");

  // After each successful log, clear the minutes and reset the timer
  // (adjusting state during render rather than in an effect).
  const [seenState, setSeenState] = useState(state);
  const [resetSignal, setResetSignal] = useState(0);
  if (state !== seenState) {
    setSeenState(state);
    if (state?.ok) {
      setMinutes("");
      setResetSignal((n) => n + 1);
    }
  }

  return (
    <form
      ref={formRef}
      onSubmit={onSubmit}
      className="flex flex-col gap-4"
      aria-label="Log attempt"
    >
      <AttemptTimer
        problemId={problemId}
        resetSignal={resetSignal}
        onStop={(m) => setMinutes(String(m))}
      />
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
