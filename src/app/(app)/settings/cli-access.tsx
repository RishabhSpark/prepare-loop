"use client";

import { Copy, KeyRound, Trash2 } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { useFormAction } from "@/hooks/use-form-action";
import { createTokenAction, revokeTokenAction, type CreateTokenState } from "./cli-access-actions";

export type TokenRow = {
  id: string;
  name: string;
  prefix: string;
  access: "read" | "write";
  createdAt: string;
  lastUsedAt: string | null;
  expiresAt: string;
};

const day = (iso: string) => iso.slice(0, 10);

export function CliAccess({ tokens }: { tokens: TokenRow[] }) {
  const { state, pending, onSubmit, formRef } = useFormAction(createTokenAction, {
    resetOnSuccess: true,
  });
  const created = (state as CreateTokenState)?.token;
  const [revoking, startRevoke] = useTransition();

  return (
    <Card id="cli-access">
      <CardHeader>
        <CardTitle>CLI access</CardTitle>
        <CardDescription>
          Tokens let the <code>prepareloop</code> CLI (and agents using it) act as you. The usual
          way to get one is <code>prepareloop login</code>, which asks for approval here in the
          browser. Tokens last 90 days; revoke any you don&apos;t recognise.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {tokens.length === 0 ? (
          <p className="text-muted-foreground text-sm">No active tokens.</p>
        ) : (
          <ul className="divide-y rounded-xl border">
            {tokens.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center gap-3 p-3 text-sm">
                <KeyRound className="text-muted-foreground size-4" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{t.name}</p>
                  <p className="text-muted-foreground text-xs">
                    <code>{t.prefix}…</code> · {t.access === "write" ? "read + write" : "read only"}{" "}
                    · created {day(t.createdAt)} ·{" "}
                    {t.lastUsedAt ? `last used ${day(t.lastUsedAt)}` : "never used"} · expires{" "}
                    {day(t.expiresAt)}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Revoke ${t.name}`}
                  disabled={revoking}
                  onClick={() =>
                    startRevoke(async () => {
                      const r = await revokeTokenAction(t.id);
                      if (r?.error) toast.error(r.error);
                      else toast.success(`Revoked "${t.name}".`);
                    })
                  }
                >
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ul>
        )}

        {created && (
          <div
            role="status"
            className="flex flex-col gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm"
          >
            <p>
              Copy this token now — it won&apos;t be shown again. Use it with{" "}
              <code>prepareloop login --token -</code>.
            </p>
            <div className="flex gap-2">
              <Input
                readOnly
                value={created}
                aria-label="New token"
                className="font-mono text-xs"
              />
              <Button
                variant="outline"
                size="icon"
                aria-label="Copy token"
                onClick={() => {
                  void navigator.clipboard.writeText(created).then(() => toast.success("Copied."));
                }}
              >
                <Copy />
              </Button>
            </div>
          </div>
        )}

        <form ref={formRef} onSubmit={onSubmit} className="flex flex-wrap items-end gap-2">
          <div className="flex min-w-48 flex-1 flex-col gap-1.5">
            <Label htmlFor="token-name">New token name</Label>
            <Input
              id="token-name"
              name="name"
              placeholder="e.g. server cron"
              maxLength={80}
              required
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="token-access">Access</Label>
            <NativeSelect id="token-access" name="access" defaultValue="write">
              <option value="write">Read + write</option>
              <option value="read">Read only</option>
            </NativeSelect>
          </div>
          <Button type="submit" variant="outline" disabled={pending}>
            Create token
          </Button>
        </form>
        {state?.error && (
          <p role="alert" className="text-destructive text-sm">
            {state.error}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
