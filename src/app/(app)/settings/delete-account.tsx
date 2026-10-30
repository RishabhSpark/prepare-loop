"use client";

import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useFormAction } from "@/hooks/use-form-action";
import { DELETE_ACCOUNT_PHRASE } from "@/lib/delete-account";
import { deleteAccountAction } from "./delete-account-actions";

export function DeleteAccount() {
  const { state, pending, onSubmit, formRef } = useFormAction(deleteAccountAction);

  return (
    <Card id="delete-account" className="border-destructive/40">
      <CardHeader>
        <CardTitle>Delete account</CardTitle>
        <CardDescription>
          Permanently deletes your account and everything in it: problems, attempts, applications,
          stories, settings and CLI tokens. This can&apos;t be undone, so export a backup first if
          you might want your data later.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form ref={formRef} onSubmit={onSubmit} className="flex flex-col gap-3 sm:max-w-sm">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="delete-confirm">
              Type <code>{DELETE_ACCOUNT_PHRASE}</code> to confirm
            </Label>
            <Input
              id="delete-confirm"
              name="confirm"
              autoComplete="off"
              aria-invalid={state?.error ? true : undefined}
            />
          </div>
          {state?.error && (
            <p role="alert" className="text-destructive text-sm">
              {state.error}
            </p>
          )}
          <Button type="submit" variant="destructive" disabled={pending} className="self-start">
            <Trash2 /> {pending ? "Deleting…" : "Delete my account"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
