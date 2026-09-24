"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { ActionState } from "@/lib/forms";

/** A button that runs a server action and reports its outcome as a toast. */
export function ActionButton({
  action,
  children,
  variant = "outline",
  size = "sm",
  label,
}: {
  action: () => Promise<ActionState>;
  children: React.ReactNode;
  variant?: React.ComponentProps<typeof Button>["variant"];
  size?: React.ComponentProps<typeof Button>["size"];
  /** Accessible name, when the visible text isn't enough. */
  label?: string;
}) {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant={variant}
      size={size}
      disabled={pending}
      aria-label={label}
      onClick={() =>
        startTransition(async () => {
          const result = await action();
          if (result?.error) toast.error(result.error);
          else if (result?.message) toast.success(result.message);
        })
      }
    >
      {children}
    </Button>
  );
}
