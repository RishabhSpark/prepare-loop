"use client";

import { Trash2 } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { ActionState } from "@/lib/forms";

/** Icon button that confirms, then runs a delete action and reports errors as toasts. */
export function DeleteButton({
  label,
  confirmText,
  action,
  children,
}: {
  label: string;
  confirmText: string;
  action: () => Promise<ActionState | void>;
  children?: React.ReactNode;
}) {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      type="button"
      variant="ghost"
      size={children ? "sm" : "icon-sm"}
      aria-label={label}
      disabled={pending}
      className={children ? "text-destructive" : undefined}
      onClick={() => {
        if (!window.confirm(confirmText)) return;
        startTransition(async () => {
          const res = await action();
          if (res?.error) toast.error(res.error);
        });
      }}
    >
      {children ?? <Trash2 />}
    </Button>
  );
}
