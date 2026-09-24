"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { unmasterAction } from "../attempt-actions";

export function UnmasterButton({ problemId }: { problemId: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await unmasterAction(problemId);
          if (result?.error) toast.error(result.error);
          else if (result?.message) toast.success(result.message);
        })
      }
    >
      Un-master
    </Button>
  );
}
