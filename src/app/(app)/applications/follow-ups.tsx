"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { completeFollowUpAction } from "./application-actions";

export type FollowUpRow = {
  id: string;
  companyName: string;
  role: string;
  stageLabel: string;
  dueLabel: string;
};

function FollowUpItem({ item }: { item: FollowUpRow }) {
  const [pending, startTransition] = useTransition();
  const [days, setDays] = useState("7");

  function complete(againInDays: number | null) {
    startTransition(async () => {
      const res = await completeFollowUpAction(item.id, againInDays);
      if (res?.error) toast.error(res.error);
      else if (res?.message) toast.success(res.message);
    });
  }

  return (
    <li className="flex flex-col gap-2 py-2 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1 text-sm">
        <Link href={`/applications/${item.id}`} className="font-medium hover:underline">
          {item.companyName}
        </Link>{" "}
        <span className="text-muted-foreground">
          · {item.role} · {item.stageLabel} · {item.dueLabel}
        </span>
      </div>
      <div className="flex items-center gap-1">
        <Button size="sm" variant="outline" disabled={pending} onClick={() => complete(null)}>
          Done
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={pending || !(Number(days) > 0)}
          onClick={() => complete(Math.round(Number(days)))}
        >
          Done, again in
        </Button>
        <Input
          type="number"
          min={1}
          max={365}
          value={days}
          onChange={(e) => setDays(e.target.value)}
          aria-label={`Days until the next follow-up with ${item.companyName}`}
          className="h-8 w-16"
        />
        <span className="text-muted-foreground text-xs">days</span>
      </div>
    </li>
  );
}

export function FollowUps({ items }: { items: FollowUpRow[] }) {
  if (items.length === 0) return null;
  return (
    <Card className="mb-4 gap-2 border-amber-500/40 py-4">
      <CardHeader className="px-4">
        <CardTitle className="text-base">Follow-ups due ({items.length})</CardTitle>
      </CardHeader>
      <CardContent className="px-4">
        <ul className="divide-y">
          {items.map((i) => (
            <FollowUpItem key={i.id} item={i} />
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
