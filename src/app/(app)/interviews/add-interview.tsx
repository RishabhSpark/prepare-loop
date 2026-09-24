"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { ActionForm } from "@/components/form/action-form";
import { FormDialog } from "@/components/form/form-dialog";
import type { PatternOption } from "@/components/dsa/pattern-picker";
import { Button } from "@/components/ui/button";
import { createInterviewAction } from "./actions";
import { InterviewFields, type ApplicationOption } from "./interview-fields";

export function AddInterview({
  applications,
  patterns,
  today,
  defaultApplicationId,
  size = "default",
}: {
  applications: ApplicationOption[];
  patterns: PatternOption[];
  today: string;
  defaultApplicationId?: string;
  size?: "default" | "sm";
}) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  if (applications.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        Add an application first to schedule interviews.
      </p>
    );
  }
  return (
    <>
      <Button
        size={size}
        variant={size === "sm" ? "outline" : "default"}
        onClick={() => setOpen(true)}
      >
        <Plus /> Add interview
      </Button>
      <FormDialog open={open} onClose={close} title="Add interview" wide>
        {open && (
          <ActionForm action={createInterviewAction} onSuccess={close} submitLabel="Add interview">
            <InterviewFields
              applications={applications}
              patterns={patterns}
              today={today}
              defaultApplicationId={defaultApplicationId}
            />
          </ActionForm>
        )}
      </FormDialog>
    </>
  );
}
