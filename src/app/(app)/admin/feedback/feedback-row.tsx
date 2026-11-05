"use client";

import { useEffect } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import type { FeedbackKind, FeedbackStatus } from "@/db/schema/shared";
import { FEEDBACK_STATUSES } from "@/db/schema/shared";
import { useFormAction } from "@/hooks/use-form-action";
import { FEEDBACK_STATUS_LABELS } from "@/lib/feedback-labels";
import { updateFeedbackAction } from "./actions";

export type AdminFeedbackItem = {
  id: string;
  kind: FeedbackKind;
  title: string;
  body: string;
  status: FeedbackStatus;
  adminNote: string;
  appVersion: string;
  page: string;
  createdAt: string;
  author: string;
};

export function FeedbackRow({ item }: { item: AdminFeedbackItem }) {
  const { state, pending, onSubmit } = useFormAction(updateFeedbackAction.bind(null, item.id));

  useEffect(() => {
    if (state?.ok) toast.success("Saved.");
  }, [state]);

  return (
    <li className="flex flex-col gap-2 p-4 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={item.kind === "bug" ? "destructive" : "secondary"}>{item.kind}</Badge>
        <span className="font-medium">{item.title}</span>
        <span className="text-muted-foreground text-xs">
          {item.author} · {item.createdAt.slice(0, 10)}
          {item.appVersion && ` · v${item.appVersion}`}
          {item.page && ` · ${item.page}`}
        </span>
      </div>
      <p className="text-muted-foreground whitespace-pre-wrap">{item.body}</p>
      <form onSubmit={onSubmit} className="flex flex-col gap-2 sm:flex-row sm:items-start">
        <NativeSelect
          name="status"
          defaultValue={item.status}
          aria-label="Status"
          className="sm:w-40"
        >
          {FEEDBACK_STATUSES.map((s) => (
            <option key={s} value={s}>
              {FEEDBACK_STATUS_LABELS[s]}
            </option>
          ))}
        </NativeSelect>
        <Textarea
          name="adminNote"
          defaultValue={item.adminNote}
          rows={2}
          maxLength={2000}
          placeholder="Reply (shown to the person who sent it)"
          aria-label="Reply"
          className="flex-1"
        />
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </form>
      {state?.error && (
        <p role="alert" className="text-destructive text-sm">
          {state.error}
        </p>
      )}
    </li>
  );
}
