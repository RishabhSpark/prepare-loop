"use client";

import { Mail } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { disconnectGmailAction } from "./gmail-actions";

export function GmailCard({
  status,
  configured,
  lastSynced,
  children,
}: {
  status: { googleEmail: string } | null;
  configured: boolean;
  lastSynced: string | null;
  children?: React.ReactNode;
}) {
  const [pending, startTransition] = useTransition();
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Mail className="size-4" /> Gmail
        </CardTitle>
        <CardDescription>
          Read-only access. Offer Loop never sends, deletes, labels or changes your email, and only
          suggests updates for you to approve.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center gap-3">
        {!configured ? (
          <p className="text-muted-foreground text-sm">
            Email sync isn&apos;t set up on this server (Google credentials and ENCRYPTION_KEY are
            needed — see the README).
          </p>
        ) : status ? (
          <>
            <span className="text-sm">
              Connected as <strong>{status.googleEmail}</strong>
              {lastSynced && (
                <span className="text-muted-foreground"> · last synced {lastSynced}</span>
              )}
            </span>
            {children}
            <Button
              variant="ghost"
              size="sm"
              disabled={pending}
              onClick={() => {
                if (
                  !window.confirm(
                    "Disconnect Gmail? Offer Loop will lose access until you reconnect.",
                  )
                )
                  return;
                startTransition(async () => {
                  const res = await disconnectGmailAction();
                  if (res?.message) toast.success(res.message);
                });
              }}
            >
              Disconnect
            </Button>
          </>
        ) : (
          <Button asChild>
            <a href="/api/gmail/connect">Connect Gmail</a>
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
