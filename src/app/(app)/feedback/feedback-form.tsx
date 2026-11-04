"use client";

import { Send } from "lucide-react";
import { useEffect } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { FeedbackKind } from "@/db/schema/shared";
import { useFormAction } from "@/hooks/use-form-action";
import { FEEDBACK_COPY } from "@/lib/feedback-labels";
import { submitFeedbackAction } from "./actions";

export function FeedbackForm({ kind }: { kind: FeedbackKind }) {
  const copy = FEEDBACK_COPY[kind];
  const { state, pending, onSubmit, formRef } = useFormAction(
    submitFeedbackAction.bind(null, kind),
    { resetOnSuccess: true },
  );

  useEffect(() => {
    if (state?.ok) toast.success(state.message ?? "Thanks!");
  }, [state]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{copy.title}</CardTitle>
        <CardDescription>{copy.description}</CardDescription>
      </CardHeader>
      <CardContent>
        <form ref={formRef} onSubmit={onSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${kind}-title`}>{copy.titleLabel}</Label>
            <Input id={`${kind}-title`} name="title" maxLength={120} required />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${kind}-description`}>{copy.bodyLabel}</Label>
            <Textarea
              id={`${kind}-description`}
              name="description"
              rows={6}
              maxLength={5000}
              required
            />
          </div>
          {state?.error && (
            <p role="alert" className="text-destructive text-sm">
              {state.error}
            </p>
          )}
          <Button type="submit" disabled={pending} className="self-start">
            <Send /> {pending ? "Sending…" : copy.cta}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
