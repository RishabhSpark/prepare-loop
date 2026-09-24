"use client";

import { useEffect } from "react";
import { FormMessage } from "@/components/form/field";
import { Button } from "@/components/ui/button";
import { useFormAction } from "@/hooks/use-form-action";
import type { ActionState } from "@/lib/forms";
import { cn } from "@/lib/utils";

/** A form bound to a server action that calls `onSuccess` once the action reports ok. */
export function ActionForm({
  action,
  onSuccess,
  submitLabel,
  showSuccessMessage = false,
  className,
  children,
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  onSuccess?: () => void;
  submitLabel: string;
  showSuccessMessage?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const { state, pending, onSubmit } = useFormAction(action);
  useEffect(() => {
    if (state?.ok) onSuccess?.();
  }, [state, onSuccess]);
  return (
    <form onSubmit={onSubmit} className={cn("flex flex-col gap-4", className)}>
      {children}
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : submitLabel}
        </Button>
        <FormMessage state={state?.error || showSuccessMessage ? state : undefined} />
      </div>
    </form>
  );
}
